import { test as setup } from "@playwright/test";
import { getUserCredentials } from "./setup/authEnv";
import { loginAndStoreState } from "./setup/authLogin";
import { userAuthFile } from "./setup/authPaths";

// Increase timeout for auth setup
setup.setTimeout(120_000);

setup("authenticate as user", async ({ page }) => {
  const { email, password } = getUserCredentials();

  // Capture browser console logs for debugging
  page.on("console", msg => {
    if (msg.type() === "error") {
      console.error("[User] [Browser Console Error]", msg.text());
    } else if (msg.type() === "warning") {
      console.warn("[User] [Browser Console Warning]", msg.text());
    } else {
      console.log("[User] [Browser Console]", msg.text());
    }
  });
  page.on("pageerror", error => {
    console.error("[User] [Browser Page Error]", error.message);
  });

  await loginAndStoreState({
    page,
    email,
    password,
    authFile: userAuthFile,
    // Regular users now land on /home after login (granted menu items show in the header)
    successUrl: /home|dashboard|reviews|user/i,
    label: "User",
    checkUrl: "/home",
  });
});