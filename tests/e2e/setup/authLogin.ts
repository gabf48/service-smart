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
type StoredSessionUser = {
  id: string;
  email: string | null | undefined;
  user_metadata: Record<string, unknown>;
  app_metadata: Record<string, unknown>;
};

type CapturedSupabaseSession = {
  access_token: string;
  refresh_token: string;
  expires_at: number | null | undefined;
  user: StoredSessionUser | null;
  // Debug fields returned when no session is available
  _debug?: string;
  hasSupabase?: boolean;
  error?: string;
};

type AuthState = StorageState & {
  supabaseSession?: {
    access_token: string;
    refresh_token: string;
    expires_at: number | null | undefined;
    user: StoredSessionUser | null;
  };
};

// Supabase client exposed on window by the app for test session restoration (untyped global)
type SupabaseAuthWindow = {
  auth: {
    getSession: () => Promise<{
      data: { session: { access_token: string; refresh_token: string; expires_at: number | null; user: { id: string; email: string | null | undefined; user_metadata: Record<string, unknown>; app_metadata: Record<string, unknown> } } | null };
      error: { message: string } | null;
    }>;
  };
};

declare global {
  interface Window {
    __supabase?: SupabaseAuthWindow;
  }
}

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
 * Wait for Supabase session to be available AND capture it.
 * Uses page.evaluate with polling to avoid waitForFunction serialization issues.
 * Returns the session object or throws on timeout.
 */
async function waitForAndCaptureSession(page: Page, label: string, timeout = 60000): Promise<CapturedSupabaseSession> {
  console.log(`${label}: [Node] Waiting for and capturing Supabase session...`);
  process.stdout.write(`${label}: [Node] Waiting for and capturing Supabase session...\n`);

  const startTime = Date.now();
  const pollInterval = 2000;
  let lastLogTime = 0;

  while (Date.now() - startTime < timeout) {
    console.log(`${label}: [Node] Polling for session... (${Math.round((Date.now() - startTime) / 1000)}s elapsed)`);
    process.stdout.write(`${label}: [Node] Polling for session... (${Math.round((Date.now() - startTime) / 1000)}s elapsed)\n`);

    const sessionData = await page.evaluate(async () => {
      if (typeof window !== "undefined" && window.__supabase) {
        try {
          const { data: { session }, error } = await window.__supabase.auth.getSession();
          if (session) {
            // Return plain serializable object
            return {
              access_token: session.access_token,
              refresh_token: session.refresh_token,
              expires_at: session.expires_at,
              user: session.user ? {
                id: session.user.id,
                email: session.user.email,
                user_metadata: session.user.user_metadata,
                app_metadata: session.user.app_metadata,
              } : null,
            };
          }
          if (error) {
            console.error(`[${label}] Supabase getSession error:`, error.message);
          }
          // Return info about why no session
          return { _debug: 'no session', hasSupabase: true };
        } catch (e) {
          console.error(`[${label}] Supabase getSession exception:`, e);
          return { _debug: 'exception', error: String(e) };
        }
      }
      return { _debug: 'no __supabase' };
    });

    if (sessionData && sessionData.access_token && sessionData.refresh_token && sessionData.user) {
      console.log(`${label}: [Node] Captured supabaseSession: YES`);
      return sessionData;
    }

    // Log debug info every 10 seconds
    if (Date.now() - lastLogTime > 10000) {
      console.log(`${label}: [Node] Session poll state:`, sessionData?._debug ?? "unavailable");
      // Also check browser cookies
      const cookies = await page.context().cookies();
      console.log(`${label}: [Node] Browser cookie names:`, cookies.map(c => c.name).join(", "));
      lastLogTime = Date.now();
    }

    // Wait before next poll
    await new Promise(resolve => setTimeout(resolve, pollInterval));
  }

  // Final debug attempt
  console.log(`${label}: [Node] Final debug attempt...`);
  const finalDebug = await page.evaluate(async () => {
    if (typeof window !== "undefined" && window.__supabase) {
      try {
        const { data: { session }, error } = await window.__supabase.auth.getSession();
        return { session: !!session, error: error?.message, hasSupabase: true };
      } catch (e) {
        return { error: String(e), hasSupabase: true };
      }
    }
    return { hasSupabase: false };
  });
  console.error(`${label}: [Node] Final session debug:`, JSON.stringify(finalDebug));
  process.stdout.write(`${label}: [Node] Final session debug: ${JSON.stringify(finalDebug)}\n`);

  // Final cookie check
  const cookies = await page.context().cookies();
  console.error(`${label}: [Node] Final browser cookie names:`, cookies.map(c => c.name).join(", "));

  throw new Error(`Timeout waiting for Supabase session (${timeout}ms)`);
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

  // Navigate to home first so we can access localStorage
  await page.goto("/", { waitUntil: "domcontentloaded" });

  // Capture browser console logs for debugging
  page.on("console", msg => {
    if (msg.type() === "error") {
      console.error(`${label}: [Browser Console Error]`, msg.text());
    } else if (msg.type() === "warning") {
      console.warn(`${label}: [Browser Console Warning]`, msg.text());
    } else {
      console.log(`${label}: [Browser Console]`, msg.text());
    }
  });
  page.on("pageerror", error => {
    console.error(`${label}: [Browser Page Error]`, error.message);
  });

  // Clear all browser state to ensure clean slate (critical for CI where tests run in same worker)
  console.log(`${label}: Clearing browser state...`);
  await page.context().clearCookies();
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  // Set cookie consent in localStorage to avoid banner intercepting clicks
  await page.evaluate((consent) => {
    localStorage.setItem("cookie-consent", JSON.stringify(consent));
  }, getFullConsent());

  // First, check if already authenticated by visiting a protected page
  // This handles the case where storageState from previous run persists
  await page.goto(checkUrl, { waitUntil: "domcontentloaded" });

  // Debug: log where we landed after initial navigation
  console.log(`${label}: After goto ${checkUrl}, URL: ${page.url()}, Title: ${await page.title()}`);

  let capturedSession: CapturedSupabaseSession | null = null;

  // Wait for either logout button (authenticated) or login form (unauthenticated) to appear
  // Also handle the "Se verifică accesul..." loading state on dashboard pages
  // And "Se încarcă..." on reviews page (shown while AuthContext is loading)
  console.log(`${label}: Waiting for auth state indicator (logout-button, login-form, or loading to complete)...`);
  await page.waitForFunction(async () => {
    const logoutBtn = document.querySelector("[data-testid='logout-button']");
    const loginForm = document.querySelector("[data-testid='login-form']") || document.querySelector("form[data-testid='login-form']");
    const loadingText = document.body.innerText.includes("Se verifică accesul");
    const reviewsLoading = document.body.innerText.includes("Se încarcă...");
    // Return true if we have a clear auth indicator OR loading has finished (no loading text)
    return !!logoutBtn || !!loginForm || (!loadingText && !reviewsLoading);
  }, { timeout: 30000 }).catch(async () => {
    // Timeout - log page content for debugging
    console.error(`${label}: Timeout waiting for auth indicator. Page title: ${await page.title()}`);
  });

  // Check which indicator appeared
  let hasLogoutBtn = await page.locator("[data-testid='logout-button']").count() > 0;
  let hasLoginForm = await page.locator("[data-testid='login-form'], form[data-testid='login-form']").count() > 0;
  const hasLoadingText = await page.locator("body:has-text('Se verifică accesul')").count() > 0;
  const hasReviewsLoading = await page.locator("body:has-text('Se încarcă...')").count() > 0;

  console.log(`${label}: Auth state check - logout-button: ${hasLogoutBtn}, login-form: ${hasLoginForm}, loading: ${hasLoadingText}, reviewsLoading: ${hasReviewsLoading}`);

  // If still loading, wait for it to complete
  if ((hasLoadingText || hasReviewsLoading) && !hasLogoutBtn && !hasLoginForm) {
    console.log(`${label}: Page is loading, waiting for loading to complete...`);
    await page.waitForFunction(() => !document.body.innerText.includes("Se verifică accesul") && !document.body.innerText.includes("Se încarcă..."), { timeout: 30000 });
    // Re-check after loading completes
    hasLogoutBtn = await page.locator("[data-testid='logout-button']").count() > 0;
    hasLoginForm = await page.locator("[data-testid='login-form'], form[data-testid='login-form']").count() > 0;
    console.log(`${label}: After loading - logout-button: ${hasLogoutBtn}, login-form: ${hasLoginForm}`);
  }

  // If no auth indicators found (public page like /reviews, or unauthenticated user),
  // navigate to /login FIRST before waiting for Supabase session.
  // On public pages, the user is NOT authenticated, so waiting for session will timeout.
  if (!hasLogoutBtn && !hasLoginForm) {
    console.log(`${label}: No auth indicators on ${checkUrl} (public page or unauthenticated), navigating to /login...`);
    await page.goto("/login", { waitUntil: "domcontentloaded" });
    hasLoginForm = await page.locator("[data-testid='login-form'], form[data-testid='login-form']").count() > 0;
    console.log(`${label}: On /login page - login-form: ${hasLoginForm}`);
  }

  // If login form is present, we need to log in
  if (hasLoginForm || page.url().includes("/login")) {
    console.log(`${label}: Not authenticated, performing login...`);
    console.log(`${label}: Current URL: ${page.url()}`);

    // Wait for body to be present first
    await page.waitForSelector("body", { timeout: 10000 });

    // Debug: log page content before waiting for login form
    const pageContent = await page.content();
    console.log(`${label}: Page content preview (first 3000 chars): ${pageContent.slice(0, 3000)}`);

    try {
      await expectLoginFormReady(page);
    } catch (e) {
      // Debug: log page content to understand why login form not found
      const pageContent2 = await page.content();
      console.error(`${label}: Login form not found. Page title: ${await page.title()}`);
      console.error(`${label}: Page URL: ${page.url()}`);
      console.error(`${label}: Page content preview (first 5000 chars): ${pageContent2.slice(0, 5000)}`);
      throw e;
    }

    await page.getByTestId("login-input-email").fill(email);
    await page.getByTestId("login-input-password").fill(password);
    await page.getByTestId("login-submit").click();

    await expectLoginSucceeded(page, successUrl, label);

    // CRITICAL: Wait for Supabase session to be available in the browser AFTER login
    // The client-side signInWithPassword sets cookies asynchronously.
    console.log(`${label}: Login succeeded, waiting for Supabase session on success page...`);
    await page.waitForFunction(async () => {
      if (typeof window !== "undefined" && (window as any).__supabase) {
        const { data: { session } } = await (window as any).__supabase.auth.getSession();
        return !!session;
      }
      return false;
    }, { timeout: 60000 });
    console.log(`${label}: Supabase session available on success page`);

    // After login, the app does a client-side router.push() to the redirect URL (e.g., /service).
    // Client-side navigation does NOT trigger Next.js middleware!
    // We must wait for the app's client-side redirect to complete, then do a FULL PAGE RELOAD
    // to trigger middleware which refreshes the Supabase session on the server.
    console.log(`${label}: Waiting for app's client-side redirect to complete...`);
    await page.waitForURL(checkUrl, { waitUntil: "load", timeout: 30000 });
    console.log(`${label}: App redirected to ${checkUrl}, now reloading to trigger middleware...`);
    await page.reload({ waitUntil: "load" });

    // Wait for Supabase client to restore session from cookies set by middleware
    // AND capture it in one atomic operation
    capturedSession = await waitForAndCaptureSession(page, label);
    console.log(`${label}: Supabase session captured`);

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

    // Wait for AuthContext to hydrate (logout-button visible = user loaded)
    console.log(`${label}: Waiting for AuthContext hydration...`);
    await page.waitForFunction(async () => {
      const logoutBtn = document.querySelector("[data-testid='logout-button']");
      return !!logoutBtn;
    }, { timeout: 15000 }).then(() => {
      console.log(`${label}: AuthContext hydrated (logout-button visible)`);
    }).catch((e) => {
      console.error(`${label}: AuthContext hydration timed out:`, e.message);
    });
  } else if (hasLogoutBtn) {
    console.log(`${label}: Already authenticated (logout-button visible), skipping login`);
    console.log(`${label}: Current URL: ${page.url()}`);
    // Verify we're on a success URL
    await expect(page).toHaveURL(successUrl);

    // Wait for and capture Supabase session (cookies should already be set from previous auth)
    console.log(`${label}: Capturing Supabase session (already authenticated)...`);
    capturedSession = await waitForAndCaptureSession(page, label);
    console.log(`${label}: Supabase session captured (already authenticated)`);

    // Wait for AuthContext to hydrate (logout-button visible = user loaded)
    console.log(`${label}: Waiting for AuthContext hydration...`);
    await page.waitForFunction(async () => {
      const logoutBtn = document.querySelector("[data-testid='logout-button']");
      return !!logoutBtn;
    }, { timeout: 15000 }).then(() => {
      console.log(`${label}: AuthContext hydrated (logout-button visible)`);
    }).catch(async (e) => {
      console.error(`${label}: AuthContext hydration timed out:`, e.message);
      const pageContent = await page.content();
      console.error(`${label}: Page title: ${await page.title()}`);
      console.error(`${label}: Page URL: ${page.url()}`);
      console.error(`${label}: Page content preview: ${pageContent.slice(0, 3000)}`);
    });
  } else {
    // Neither logout button nor login form found - unclear state
    console.error(`${label}: UNKNOWN auth state - neither logout-button nor login-form found`);
    const pageContent = await page.content();
    console.error(`${label}: Page title: ${await page.title()}`);
    console.error(`${label}: Page URL: ${page.url()}`);
    console.error(`${label}: Page content preview: ${pageContent.slice(0, 5000)}`);
    throw new Error(`${label}: Could not determine auth state`);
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

  // Validate captured session has all required fields
  if (!capturedSession) {
    throw new Error(`${label}: No supabaseSession captured - authentication failed`);
  }
  if (!capturedSession.access_token || !capturedSession.refresh_token || !capturedSession.user) {
    throw new Error(`${label}: Invalid supabaseSession captured - missing required fields: ${JSON.stringify(Object.keys(capturedSession))}`);
  }
  console.log(`${label}: Validated supabaseSession - user: ${capturedSession.user.id?.slice(0, 8)}`);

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
    supabaseSession: capturedSession,
  };

  fs.writeFileSync(authFile, JSON.stringify(combinedState, null, 2));
  console.log(`${label}: Auth state saved to ${authFile} (with supabaseSession)`);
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