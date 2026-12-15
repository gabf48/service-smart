import { expect, type Page } from "@playwright/test";

export async function expectLoginFormReady(page: Page) {
  // Wait for login page to fully load (sometimes slow on CI)
  await page.waitForLoadState("load", { timeout: 30000 });

  // The login page uses client-side rendering (BAILOUT_TO_CLIENT_SIDE_RENDERING).
  // The form is not in server HTML - it appears after React hydration.
  // Wait for the form inputs to be attached in the DOM (not just visible).
  // Use a longer timeout since hydration can take time on CI.
  await expect(page.getByTestId("login-input-email")).toBeAttached({ timeout: 60000 });
  await expect(page.getByTestId("login-input-password")).toBeAttached({ timeout: 30000 });
  await expect(page.getByTestId("login-submit")).toBeAttached({ timeout: 30000 });

  // Then wait for them to be visible/enabled
  await expect(page.getByTestId("login-input-email")).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId("login-input-password")).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId("login-submit")).toBeEnabled({ timeout: 10000 });
}

export async function expectLoginSucceeded(
  page: Page,
  urlPattern: RegExp,
  label: string
) {
  const loginError = page.getByTestId("login-error");

  try {
    await page.waitForURL(urlPattern, { timeout: 15000 });
  } catch {
    if (await loginError.isVisible().catch(() => false)) {
      const text = await loginError.textContent();
      throw new Error(`${label} login failed: ${text}`);
    }

    throw new Error(`${label} login failed: still on login page (${page.url()})`);
  }

  await expect(page).toHaveURL(urlPattern);
}