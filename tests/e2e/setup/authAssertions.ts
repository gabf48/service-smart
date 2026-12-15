import { expect, type Page } from "@playwright/test";

export async function expectLoginFormReady(page: Page) {
  // Wait for login page to fully load (sometimes slow on CI)
  await page.waitForLoadState("load", { timeout: 30000 });

  // Wait for login page container to be present
  await expect(page.getByTestId("login-page")).toBeVisible({ timeout: 30000 });

  // Wait for login card to be present (parent container of form)
  // This ensures React has rendered the login page structure
  await expect(page.getByTestId("login-card")).toBeVisible({ timeout: 30000 });

  // Wait for hydration marker (hidden element added after useEffect runs)
  await expect(page.getByTestId("login-hydrated")).toBeAttached({ timeout: 30000 });

  // Now wait for form inputs
  await expect(page.getByTestId("login-input-email")).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId("login-input-password")).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId("login-submit")).toBeEnabled({ timeout: 30000 });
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