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
    checkUrl: "/dashboard/user/history",
    // Verify on the page where login redirects (dashboard/user/history)
    // using a selector that exists on this page (which has its own layout without Header)
    verifySelector: "[data-testid='user-history-page']",
  });
});