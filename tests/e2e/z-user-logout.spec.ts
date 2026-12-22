import { test, expect } from "@playwright/test";
import { getUserCredentials } from "./setup/authEnv";

test("@regression @user logout works and login button reappears", async ({ browser }) => {
  const { email, password } = getUserCredentials();
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    await page.goto("/login");
    await page.getByTestId("login-input-email").fill(email);
    await page.getByTestId("login-input-password").fill(password);
    await page.getByTestId("login-submit").click();

    const logout = page.getByTestId("logout-button");
    await expect(logout).toBeVisible({ timeout: 30000 });
    await logout.click();

    await page.waitForURL(/\/home\/?$/);
    await expect(page.getByTestId("logout-button")).toHaveCount(0);
    const login = page.getByTestId("login-button");
    await expect(login).toBeVisible();
    await expect(login).toHaveText(/autentificare/i);

    await page.reload();
    await expect(page.getByTestId("login-button")).toBeVisible();
    await expect(page.getByTestId("logout-button")).toHaveCount(0);
  } finally {
    await context.close();
  }
});
