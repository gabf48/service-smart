import { test as setup } from "@playwright/test";
import { getAdminCredentials } from "./setup/authEnv";
import { loginAndStoreState } from "./setup/authLogin";
import { adminAuthFile } from "./setup/authPaths";

// Increase timeout for auth setup
setup.setTimeout(120_000);

setup("authenticate as admin", async ({ page }) => {
  const { email, password } = getAdminCredentials();

  // Capture browser console logs for debugging
  page.on("console", msg => {
    if (msg.type() === "error") {
      console.error("[Admin] [Browser Console Error]", msg.text());
    } else if (msg.type() === "warning") {
      console.warn("[Admin] [Browser Console Warning]", msg.text());
    } else {
      console.log("[Admin] [Browser Console]", msg.text());
    }
  });
  page.on("pageerror", error => {
    console.error("[Admin] [Browser Page Error]", error.message);
  });

  await loginAndStoreState({
    page,
    email,
    password,
    authFile: adminAuthFile,
    successUrl: /dashboard|reviews|admin|service/i,
    label: "Admin",
    checkUrl: "/dashboard/admin",
  });
});
