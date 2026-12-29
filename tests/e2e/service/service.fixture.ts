import { test as base, expect } from "@playwright/test";
import path from "path";
import { readSupabaseSession } from "../utils/authState";

const authFilePath = path.resolve("tests/e2e/.auth/admin.json");

// Supabase client exposed on window by the app for test session restoration (untyped global)
type SupabaseLike = {
  auth: {
    setSession: (session: { access_token: string; refresh_token: string }) => Promise<{ error: { message: string } | null }>;
    getSession: () => Promise<{ data: { session: { access_token: string } | null } }>;
  };
};

declare global {
  interface Window {
    __supabase?: SupabaseLike;
  }
}

export const test = base.extend({
  storageState: authFilePath,

  // Playwright fixture, not a React component (the `page` name trips react-hooks lint)
  // eslint-disable-next-line react-hooks/rules-of-hooks
  page: async ({ page }, use) => {
    const supabaseSession = readSupabaseSession(authFilePath);
    console.log("[service.fixture] Loaded supabaseSession: YES");
    const originalGoto = page.goto.bind(page);
    const wrappedGoto: typeof page.goto = async (url: string, options?: Parameters<typeof page.goto>[1]) => {
      let result = await originalGoto(url, options);
      // Restore Supabase session if we have one
      if (supabaseSession) {
        console.log("[service.fixture] Restoring Supabase session after navigation to:", url);
        await page.evaluate(async (session) => {
          if (typeof window !== "undefined" && window.__supabase) {
            const { error } = await window.__supabase.auth.setSession({
              access_token: session.access_token,
              refresh_token: session.refresh_token,
            });
            if (error) console.error("[service.fixture] setSession error:", error.message);
            return { success: !error };
          }
          return { success: false, reason: "no __supabase" };
        }, supabaseSession);

        // Wait for session to be established in Supabase client
        console.log("[service.fixture] Waiting for session to be established...");
        await page.waitForFunction(async () => {
          if (typeof window !== "undefined" && window.__supabase) {
            const { data: { session } } = await window.__supabase.auth.getSession();
            return !!session;
          }
          return false;
        }, { timeout: 15000 }).then(() => {
          console.log("[service.fixture] Session established in Supabase client");
        }).catch((e) => {
          console.error("[service.fixture] Session establishment timed out:", e.message);
          throw e;
        });

        if (new URL(page.url()).pathname === "/login" && !url.includes("/login")) {
          console.log("[service.fixture] Retrying navigation after restoring the session");
          result = await originalGoto(url, options);
        }

        // Wait for AuthContext to fully hydrate (loading=false, user!=null)
        // The onAuthStateChange callback should trigger hydrate() after setSession
        console.log("[service.fixture] Waiting for AuthContext hydration...");
        await page.waitForFunction(() => {
          const logoutBtn = document.querySelector("[data-testid='logout-button']");
          return logoutBtn instanceof HTMLElement && logoutBtn.getClientRects().length > 0;
        }, { timeout: 15000 }).then(() => {
          console.log("[service.fixture] AuthContext hydrated (logout-button visible)");
        }).catch((e) => {
          console.error("[service.fixture] AuthContext hydration timed out:", e.message);
          throw e;
        });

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