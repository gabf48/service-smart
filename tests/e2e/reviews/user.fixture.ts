import { test as base, expect } from "@playwright/test";
import path from "path";
import fs from "fs";
import type { Page } from "@playwright/test";

// Load the auth file to get the Supabase session
const authFilePath = path.resolve("tests/e2e/.auth/user.json");
let supabaseSession: any = null;
if (fs.existsSync(authFilePath)) {
  try {
    const authData = JSON.parse(fs.readFileSync(authFilePath, "utf-8"));
    supabaseSession = authData.supabaseSession;
    console.log("[user.fixture] Loaded supabaseSession:", supabaseSession ? "YES" : "NO");
  } catch {
    // Ignore errors
  }
}

export const test = base.extend({
  storageState: authFilePath,

  // Restore Supabase session after each navigation
  page: async ({ page }, use) => {
    // Wrapper to restore session after navigation
    const originalGoto = page.goto.bind(page);
    const wrappedGoto: typeof page.goto = async (url: string, options?: Parameters<typeof page.goto>[1]) => {
      const result = await originalGoto(url, options);
      // Restore Supabase session if we have one
      if (supabaseSession) {
        console.log("[user.fixture] Restoring Supabase session after navigation to:", url);
        await page.evaluate(async (session) => {
          if (typeof window !== "undefined" && (window as any).__supabase) {
            const { error } = await (window as any).__supabase.auth.setSession({
              access_token: session.access_token,
              refresh_token: session.refresh_token,
            });
            if (error) console.error("[user.fixture] setSession error:", error.message);
            return { success: !error };
          }
          return { success: false, reason: "no __supabase" };
        }, supabaseSession);

        // Wait for session to be established in Supabase client
        console.log("[user.fixture] Waiting for session to be established...");
        await page.waitForFunction(async () => {
          if (typeof window !== "undefined" && (window as any).__supabase) {
            const { data: { session } } = await (window as any).__supabase.auth.getSession();
            return !!session;
          }
          return false;
        }, { timeout: 15000 }).then(() => {
          console.log("[user.fixture] Session established in Supabase client");
        }).catch((e) => {
          console.error("[user.fixture] Session establishment timed out:", e.message);
          throw e;
        });

        // Wait for AuthContext to fully hydrate (loading=false, user!=null)
        // The onAuthStateChange callback should trigger hydrate() after setSession
        console.log("[user.fixture] Waiting for AuthContext hydration...");
        await page.waitForFunction(async () => {
          // Check if AuthContext has finished loading and has a user
          // We can't directly access React context, but we can check for UI indicators
          // The logout button in Header is a good indicator that AuthContext is hydrated
          const logoutBtn = document.querySelector("[data-testid='logout-button']");
          return !!logoutBtn;
        }, { timeout: 15000 }).then(() => {
          console.log("[user.fixture] AuthContext hydrated (logout-button visible)");
        }).catch((e) => {
          console.error("[user.fixture] AuthContext hydration timed out:", e.message);
          // Don't throw - continue anyway, test will fail with clear error if needed
        });

        // NOTE: Removed page.reload() after setSession.
        // The onAuthStateChange callback in AuthContext should trigger hydrate() automatically
        // when setSession updates the auth state. Reload was causing a new Supabase client
        // to be created which might not have cookies properly set yet.
      }
      return result;
    };
    page.goto = wrappedGoto;

    await use(page);
  },
});

export { expect };

// Re-export test helpers for convenience
export * from "../utils/testHelpers";