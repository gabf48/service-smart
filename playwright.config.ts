import { defineConfig, devices } from "@playwright/test";
import dotenv from "dotenv";

dotenv.config({ path: ".env.playwright" });

const isCI = !!process.env.CI;
const useWebServer = !isCI || process.env.PLAYWRIGHT_USE_WEB_SERVER === "true";
const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3000";

// Allow only the staging subdomain; keep production and unknown subdomains blocked.
const hostname = new URL(baseURL).hostname.toLowerCase();
const isServiceSmartDomain =
  hostname === "service-smart.ro" || hostname.endsWith(".service-smart.ro");
if (isServiceSmartDomain && hostname !== "stg.service-smart.ro") {
  throw new Error("❌ SAFETY ERROR: Playwright tests are strictly prohibited from running against live production (service-smart.ro)!");
}

export default defineConfig({
  testDir: "./tests/e2e",

  globalSetup: "./tests/e2e/global.setup.ts",
  globalTeardown: "./tests/e2e/global.teardown.ts",

  timeout: 30_000,
  expect: { timeout: 10_000 },

  fullyParallel: true,

  retries: isCI ? 1 : 0,

  // The E2E suite shares Supabase auth state, which is not safe across workers.
  workers: 1,

  reporter: isCI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"], ["html"]],

  use: {
    baseURL,
    headless: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },

  webServer: useWebServer
    ? {
        command: "npm run build && npm run start",
        url: baseURL,
        reuseExistingServer: true,
        timeout: isCI ? 300_000 : 120_000,
      }
    : undefined,

  projects: [
    {
      name: "setup-admin",
      testMatch: /.*auth\.setup\.ts/,
    },
    {
      name: "setup-user",
      testMatch: /.*user\.setup\.ts/,
    },
    {
      name: "chromium",
      dependencies: ["setup-admin", "setup-user"],
      use: {
        ...devices["Desktop Chrome"],
      },
      testIgnore: [/.*auth\.setup\.ts/, /.*user\.setup\.ts/],
    },
  ],
});