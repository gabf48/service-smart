import { test as base, expect } from "@playwright/test";
import path from "path";
import fs from "fs";
import type { Page } from "@playwright/test";

// Load the auth file to get the Supabase session
const authFilePath = path.resolve("tests/e2e/.auth/admin.json");
let supabaseSession: any = null;
if (fs.existsSync(authFilePath)) {
  try {
    const authData = JSON.parse(fs.readFileSync(authFilePath, "utf-8"));
    supabaseSession = authData.supabaseSession;
    console.log("[service.fixture] Loaded supabaseSession:", supabaseSession ? "YES" : "NO");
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
        await page.evaluate(async (session) => {
          if (typeof window !== "undefined" && (window as any).__supabase) {
            const { error } = await (window as any).__supabase.auth.setSession({
              access_token: session.access_token,
              refresh_token: session.refresh_token,
            });
            if (error) console.error("[service.fixture] setSession error:", error.message);
            return { success: !error };
          }
          return { success: false, reason: "no __supabase" };
        }, supabaseSession);

        // Wait for session to be established
        console.log("[service.fixture] Waiting for session restoration after navigation to:", url);
        await page.waitForFunction(async () => {
          if (typeof window !== "undefined" && (window as any).__supabase) {
            const { data: { session } } = await (window as any).__supabase.auth.getSession();
            return !!session;
          }
          return false;
        }, { timeout: 10000 }).then(() => {
          console.log("[service.fixture] Session restored after navigation");
        }).catch((e) => {
          console.error("[service.fixture] Session restoration timed out:", e.message);
        });

        // Wait for AuthContext to hydrate (user role, permissions, etc.)
        // This ensures React components like Header have the correct auth state
        console.log("[service.fixture] Waiting for AuthContext hydration...");
        await page.waitForTimeout(3000);
        console.log("[service.fixture] AuthContext hydration wait complete");

        // Reload page so AuthContext re-initializes with the restored session
        // The initial page load happened before setSession, so AuthContext may have loaded without session
        console.log("[service.fixture] Reloading page for AuthContext re-initialization...");
        await page.reload({ waitUntil: "load" });
        console.log("[service.fixture] Page reloaded");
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