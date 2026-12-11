import { test as base, expect } from "@playwright/test";
import { test as adminTest } from "../service/service.fixture";
import { test as userTest } from "../reviews/user.fixture";

// The header shows:
// - Login button when NO session exists (guest)
// - Logout button when a session EXISTS (logged-in user)
// They are mutually exclusive.

base.describe("auth buttons visibility (guest)", () => {
  base("guest sees login button, not logout button", async ({ page }) => {
    await page.goto("/home");

    // Guest should see login button
    const loginBtn = page.getByTestId("login-button");
    await expect(loginBtn).toBeVisible();
    await expect(loginBtn).toHaveText(/autentificare/i);
    await expect(loginBtn).toHaveAttribute("href", "/login");

    // Guest should NOT see logout button
    await expect(page.getByTestId("logout-button")).toHaveCount(0);
  });
});

base.describe("auth buttons mobile (guest)", () => {
  base.use({ viewport: { width: 375, height: 667 } }); // iPhone SE viewport

  base("guest sees login button in mobile menu, not logout", async ({ page }) => {
    await page.goto("/home");

    // Open mobile menu
    await page.getByTestId("mobile-menu-button").click();
    await expect(page.getByTestId("mobile-nav")).toBeVisible();

    // Guest should see login button in mobile menu
    const mobileLogin = page.getByTestId("login-button-mobile");
    await expect(mobileLogin).toBeVisible();
    await expect(mobileLogin).toHaveText(/autentificare/i);
    await expect(mobileLogin).toHaveAttribute("href", "/login");

    // Guest should NOT see logout button in mobile menu
    await expect(page.getByTestId("logout-button-mobile")).toHaveCount(0);

    // Close mobile menu
    await page.getByTestId("mobile-menu-button").click();
  });
});

adminTest.describe("auth buttons (logged-in admin)", () => {
  adminTest(
    "@regression @admin logged-in admin sees logout button, not login",
    async ({ page }) => {
      await page.goto("/home");

      // Should see logout button
      const logout = page.getByTestId("logout-button");
      await expect(logout).toBeVisible();
      await expect(logout).toHaveText(/deconectare/i);

      // Should NOT see login button
      await expect(page.getByTestId("login-button")).toHaveCount(0);
    },
  );

  adminTest(
    "@regression @admin logout works and login button reappears",
    async ({ page }) => {
      await page.goto("/home");

      const logout = page.getByTestId("logout-button");
      await expect(logout).toBeVisible();

      await logout.click();

      // AuthContext.logout() redirects to /home after sign-out.
      await page.waitForURL(/\/home\/?$/);

      // Logout button should be gone
      await expect(page.getByTestId("logout-button")).toHaveCount(0);

      // Login button should appear
      const loginBtn = page.getByTestId("login-button");
      await expect(loginBtn).toBeVisible();
      await expect(loginBtn).toHaveText(/autentificare/i);

      // The session is really gone: reloading keeps login button, logout hidden
      await page.reload();
      await expect(page.getByTestId("login-button")).toBeVisible();
      await expect(page.getByTestId("logout-button")).toHaveCount(0);
    },
  );
});

userTest.describe("auth buttons (logged-in user)", () => {
  userTest(
    "@regression @user logged-in user sees logout button, not login",
    async ({ page }) => {
      await page.goto("/home");

      // Should see logout button
      const logout = page.getByTestId("logout-button");
      await expect(logout).toBeVisible();
      await expect(logout).toHaveText(/deconectare/i);

      // Should NOT see login button
      await expect(page.getByTestId("login-button")).toHaveCount(0);
    },
  );

  userTest(
    "@regression @user logout works and login button reappears",
    async ({ page }) => {
      await page.goto("/home");

      const logout = page.getByTestId("logout-button");
      await expect(logout).toBeVisible();

      await logout.click();

      await page.waitForURL(/\/home\/?$/);

      // Logout button should be gone
      await expect(page.getByTestId("logout-button")).toHaveCount(0);

      // Login button should appear
      const loginBtn = page.getByTestId("login-button");
      await expect(loginBtn).toBeVisible();
      await expect(loginBtn).toHaveText(/autentificare/i);

      // Session is really gone: reloading keeps login button, logout hidden
      await page.reload();
      await expect(page.getByTestId("login-button")).toBeVisible();
      await expect(page.getByTestId("logout-button")).toHaveCount(0);
    },
  );
});