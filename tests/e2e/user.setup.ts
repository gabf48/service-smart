import { test as setup } from "@playwright/test";
import { getUserCredentials } from "./setup/authEnv";
import { loginAndStoreState } from "./setup/authLogin";
import { userAuthFile } from "./setup/authPaths";

// Increase timeout for auth setup
setup.setTimeout(120_000);

setup("authenticate as user", async ({ page }) => {
  const { email, password } = getUserCredentials();

  await loginAndStoreState({
    page,
    email,
    password,
    authFile: userAuthFile,
    successUrl: /dashboard|reviews|user/i,
    label: "User",
    checkUrl: "/reviews",
    // Verify on /reviews page which has Header with logout-button
    // This page doesn't use ProtectedRoute, so no redirect to login
    verifySelector: "[data-testid='logout-button']",
  });
});