import fs from "fs";
import path from "path";
import { expect, type Page } from "@playwright/test";
import { expectLoginFormReady, expectLoginSucceeded } from "./authAssertions";

// StorageState is not exported from @playwright/test, define locally
type StorageState = {
  cookies: Array<{
    name: string;
    value: string;
    domain: string;
    path: string;
    expires: number;
    httpOnly: boolean;
    secure: boolean;
    sameSite: "Strict" | "Lax" | "None";
  }>;
  origins: Array<{
    origin: string;
    localStorage: Array<{
      name: string;
      value: string;
    }>;
  }>;
};

// Extended auth state with Supabase session for restoration in tests
type AuthState = StorageState & {
  supabaseSession?: {
    access_token: string;
    refresh_token: string;
    expires_at: number;
    user: any;
  };
};

const CONSENT_KEY = "cookie-consent";
const CONSENT_VERSION = "1.0";

function getFullConsent() {
  return {
    necessary: true,
    preferences: true,
    analytics: true,
    marketing: true,
    timestamp: Date.now(),
    version: CONSENT_VERSION,
  };
}

/**
 * Capture Supabase session from window.__supabase in the browser context.
 * Returns the session object or throws if not available.
 */
async function captureSupabaseSession(page: Page, label: string) {
  console.log(`${label}: Capturing supabaseSession from window.__supabase...`);
  const supabaseSessionResult = await page.evaluate(async () => {
    try {
      if (typeof window !== "undefined" && (window as any).__supabase) {
        const { data: { session }, error } = await (window as any).__supabase.auth.getSession();
        return { session, error: error?.message || null, hasSupabase: true };
      } else {
        return { session: null, error: "window.__supabase not available", hasSupabase: false };
      }
    } catch (e) {
      return { session: null, error: String(e), hasSupabase: false };
    }
  });

  const captureMsg = `${label}: Captured supabaseSession: ${supabaseSessionResult?.session ? "YES" : "NO"}${supabaseSessionResult?.error ? ` (error: ${supabaseSessionResult.error})` : ""} hasSupabase: ${supabaseSessionResult?.hasSupabase}`;
  console.log(captureMsg);
  process.stdout.write(captureMsg + "\n");

  if (!supabaseSessionResult?.session) {
    throw new Error(`Failed to capture Supabase session: ${supabaseSessionResult?.error || "unknown error"}`);
  }

  return supabaseSessionResult.session;
}

export async function loginAndStoreState({
  page,
  email,
  password,
  authFile,
  successUrl,
  label,
  checkUrl = "/dashboard/user/history",
}: {
  page: Page;
  email: string;
  password: string;
  authFile: string;
  successUrl: RegExp;
  label: string;
  checkUrl?: string;
}) {
  fs.mkdirSync(path.dirname(authFile), { recursive: true });

  // Set cookie consent in localStorage to avoid banner intercepting clicks
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.evaluate((consent) => {
    localStorage.setItem("cookie-consent", JSON.stringify(consent));
  }, getFullConsent());

  // First, check if already authenticated by visiting a protected page
  // This handles the case where storageState from previous run persists
  await page.goto(checkUrl, { waitUntil: "domcontentloaded" });

  let capturedSession: any = null;

  // If redirected to login, we need to log in
  if (page.url().includes("/login")) {
    console.log(`${label}: Not authenticated, performing login...`);
    await expectLoginFormReady(page);

    await page.getByTestId("login-input-email").fill(email);
    await page.getByTestId("login-input-password").fill(password);
    await page.getByTestId("login-submit").click();

    await expectLoginSucceeded(page, successUrl, label);

    // After login redirect (client-side), do a FULL PAGE NAVIGATION to checkUrl
    // to trigger Next.js middleware which refreshes the Supabase session on the server
    // Client-side router.push() does NOT trigger middleware
    console.log(`${label}: Login succeeded, navigating to ${checkUrl} to trigger middleware...`);
    await page.goto(checkUrl, { waitUntil: "load" });

    // Wait for Supabase client to restore session from cookies set by middleware
    // Poll window.__supabase for session availability
    await page.waitForFunction(async () => {
      if (typeof window !== "undefined" && (window as any).__supabase) {
        const { data: { session } } = await (window as any).__supabase.auth.getSession();
        return !!session;
      }
      return false;
    }, { timeout: 60000 });
    console.log(`${label}: Supabase session restored (pre-reload)`);

    // CAPTURE SESSION IMMEDIATELY while we know it exists
    capturedSession = await captureSupabaseSession(page, label);

    // Reload once more to force React to re-render with the restored session
    // The useAuth hook may not have updated its state yet even though session is available
    await page.reload({ waitUntil: "load" });

    // CRITICAL: After reload, a NEW Supabase client is created in the browser.
    // We must wait for THIS client to read the cookies and restore the session.
    // Poll window.__supabase again after reload.
    await page.waitForFunction(async () => {
      if (typeof window !== "undefined" && (window as any).__supabase) {
        const { data: { session } } = await (window as any).__supabase.auth.getSession();
        return !!session;
      }
      return false;
    }, { timeout: 60000 });
    console.log(`${label}: Supabase session restored (post-reload)`);

    // Additional wait for AuthContext to complete DB queries (getUserRole, getAdminMenuAccess)
    await page.waitForTimeout(5000);
  } else {
    console.log(`${label}: Already authenticated, skipping login`);
    // Verify we're on a success URL
    await expect(page).toHaveURL(successUrl);

    // Even if already authenticated, wait for Supabase session and AuthContext hydration
    // The session might be in cookies/localStorage but AuthContext needs to hydrate
    console.log(`${label}: Waiting for Supabase session (already authenticated)...`);
    await page.waitForFunction(async () => {
      if (typeof window !== "undefined" && (window as any).__supabase) {
        const { data: { session } } = await (window as any).__supabase.auth.getSession();
        return !!session;
      }
      return false;
    }, { timeout: 60000 });
    console.log(`${label}: Supabase session restored (already authenticated)`);

    // CAPTURE SESSION IMMEDIATELY while we know it exists
    capturedSession = await captureSupabaseSession(page, label);

    // Wait for AuthContext to complete hydration
    await page.waitForTimeout(5000);
  }

  // Now capture storage state (cookies, localStorage) after all navigation is done
  console.log(`${label}: Starting capture phase for storageState...`);
  await page.waitForLoadState("load");
  await page.waitForTimeout(1000);
  console.log(`${label}: Got storageState from context`);
  const storageState = await page.context().storageState() as StorageState;

  // Also capture localStorage for cookie consent
  console.log(`${label}: Capturing localStorage...`);
  const localStorageData = await page.evaluate(() => {
    const data: Record<string, string> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key) {
        data[key] = localStorage.getItem(key) || "";
      }
    }
    return data;
  });

  // Save combined state with localStorage and Supabase session
  const combinedState: AuthState = {
    ...storageState,
    origins: storageState.origins.map(origin => ({
      ...origin,
      localStorage: [
        ...(origin.localStorage || []),
        ...Object.entries(localStorageData).map(([name, value]) => ({ name, value }))
      ]
    })),
    supabaseSession: capturedSession || undefined,
  };

  fs.writeFileSync(authFile, JSON.stringify(combinedState, null, 2));
  console.log(`${label}: Auth state saved to ${authFile}`);
}

/**
 * Inject cookie consent into localStorage for existing auth state.
 * Use this when tests need cookie consent but auth state was created without it.
 */
export async function injectCookieConsent(page: Page) {
  await page.evaluate((consent) => {
    localStorage.setItem("cookie-consent", JSON.stringify(consent));
  }, getFullConsent());
}

/**
 * Check if cookie consent is already in localStorage
 */
export async function hasCookieConsent(page: Page): Promise<boolean> {
  return await page.evaluate(() => {
    const consent = localStorage.getItem("cookie-consent");
    if (!consent) return false;
    try {
      const parsed = JSON.parse(consent);
      return parsed.necessary === true;
    } catch {
      return false;
    }
  });
}