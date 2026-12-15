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

export async function loginAndStoreState({
  page,
  email,
  password,
  authFile,
  successUrl,
  label,
  checkUrl = "/dashboard/user/history",
  verifySelector,
}: {
  page: Page;
  email: string;
  password: string;
  authFile: string;
  successUrl: RegExp;
  label: string;
  checkUrl?: string;
  verifySelector?: string;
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

  // If redirected to login, we need to log in
  if (page.url().includes("/login")) {
    console.log(`${label}: Not authenticated, performing login...`);
    await expectLoginFormReady(page);

    await page.getByTestId("login-input-email").fill(email);
    await page.getByTestId("login-input-password").fill(password);
    await page.getByTestId("login-submit").click();

    await expectLoginSucceeded(page, successUrl, label);

    // After login redirect, reload the page to trigger middleware
    // This ensures Supabase cookies are properly set via server-side session refresh
    // Use 'load' instead of 'networkidle' to avoid hanging on long-lived connections
    await page.reload({ waitUntil: "load" });
    await page.waitForTimeout(8000);
  } else {
    console.log(`${label}: Already authenticated, skipping login`);
    // Verify we're on a success URL
    await expect(page).toHaveURL(successUrl);
  }

  // Wait for auth cookies to be set on the login redirect page
  await page.waitForLoadState("load");
  await page.waitForTimeout(3000);

  // Reload once more to ensure middleware has run and session is fully established
  // Use 'load' instead of 'networkidle' to avoid hanging on long-lived connections
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(5000);

  // Optionally verify auth by waiting for a specific selector that only appears when user is loaded
  // This runs on the current page (where login redirected to, or the checkUrl if already authenticated)
  if (verifySelector) {
    // Check if the verifySelector exists on the current page
    const selectorExists = await page.locator(verifySelector).count();
    if (selectorExists === 0) {
      // Selector not found on current page - navigate to a page with Header (e.g., /reviews)
      // to verify the logout-button, since checkUrl pages (/service, /dashboard/user/history)
      // don't include the Header component
      console.log(`${label}: verifySelector "${verifySelector}" not found on ${page.url()}, navigating to /reviews for verification`);
      await page.goto("/reviews", { waitUntil: "domcontentloaded" });
      // Wait for the logout-button to appear (useAuth hook needs time to restore session from cookies)
      await expect(page.locator(verifySelector)).toBeVisible({ timeout: 60000 });
    } else {
      await expect(page.locator(verifySelector)).toBeVisible({ timeout: 30000 });
    }
  }

  // Capture storage state AFTER verification, so cookies are captured on the verified page
  // This ensures the cookies work on the page where tests will run
  await page.waitForLoadState("load");
  await page.waitForTimeout(1000);
  const storageState = await page.context().storageState() as StorageState;

  // Also capture the Supabase session from the browser for reliable restoration
  // This works around HttpOnly cookies not being captured by Playwright's storageState
  const supabaseSession = await page.evaluate(async () => {
    try {
      // Try to get the session from the Supabase client if available on window
      // This requires the app to expose supabase on window in test mode
      if (typeof window !== "undefined" && (window as any).__supabase) {
        const { data: { session } } = await (window as any).__supabase.auth.getSession();
        return session;
      }
    } catch {
      // Ignore errors, session capture is best-effort
    }
    return null;
  });

  // Also capture localStorage for cookie consent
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
    supabaseSession: supabaseSession || undefined,
  };

  fs.writeFileSync(authFile, JSON.stringify(combinedState, null, 2));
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