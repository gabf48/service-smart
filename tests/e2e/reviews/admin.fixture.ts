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
        await page.evaluate((session) => {
          if (typeof window !== "undefined" && (window as any).__supabase) {
            return (window as any).__supabase.auth.setSession({
              access_token: session.access_token,
              refresh_token: session.refresh_token,
            });
          }
        }, supabaseSession);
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