import { test, expect, type Browser } from "@playwright/test";
import { getAdminCredentials } from "./setup/authEnv";

async function expectLogoutWorksInIsolatedContext(
  browser: Browser,
  creds: { email: string; password: string },
) {
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    await page.goto("/login");
    await page.getByTestId("login-input-email").fill(creds.email);
    await page.getByTestId("login-input-password").fill(creds.password);
    await page.getByTestId("login-submit").click();

    const logout = page.getByTestId("logout-button");
    await expect(logout).toBeVisible({ timeout: 30000 });

    await logout.click();
    await page.waitForURL(/\/home\/?$/);
    await expect(page.getByTestId("logout-button")).toHaveCount(0);

    const loginBtn = page.getByTestId("login-button");
    await expect(loginBtn).toBeVisible();
    await expect(loginBtn).toHaveText(/autentificare/i);

    await page.reload();
    await expect(page.getByTestId("login-button")).toBeVisible();
    await expect(page.getByTestId("logout-button")).toHaveCount(0);
  } finally {
    await context.close();
  }
}

test("@regression @admin logout works and login button reappears", async ({
  browser,
}) => {
  await expectLogoutWorksInIsolatedContext(browser, getAdminCredentials());
});
