import { defineConfig, devices } from "@playwright/test";
import dotenv from "dotenv";

dotenv.config({ path: ".env.playwright" });

const isCI = !!process.env.CI;
const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3000";

// Safety check: Never allow running E2E tests against live/production domains
if (baseURL.includes("service-smart.ro") && !baseURL.includes("localhost") && !baseURL.includes("127.0.0.1")) {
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

  // Use 4 workers on CI for parallel execution, auto (CPU-based) locally
  workers: isCI ? 4 : undefined,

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

  webServer: isCI
    ? undefined
    : {
        command: "npm run build && npm run start",
        url: baseURL,
        reuseExistingServer: true,
        timeout: 120_000,
      },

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
      use: {
        ...devices["Desktop Chrome"],
      },
      // Dependencies removed: auth setup runs as separate workflow step
      testIgnore: [/.*auth\.setup\.ts/, /.*user\.setup\.ts/],
    },
  ],
});