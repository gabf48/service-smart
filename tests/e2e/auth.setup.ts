import { test as setup } from "@playwright/test";
import { getAdminCredentials } from "./setup/authEnv";
import { loginAndStoreState } from "./setup/authLogin";
import { adminAuthFile } from "./setup/authPaths";

// Increase timeout for auth setup
setup.setTimeout(120_000);

setup("authenticate as admin", async ({ page }) => {
  const { email, password } = getAdminCredentials();

  await loginAndStoreState({
    page,
    email,
    password,
    authFile: adminAuthFile,
    successUrl: /dashboard|reviews|admin|service/i,
    label: "Admin",
    checkUrl: "/service",
  });
});
