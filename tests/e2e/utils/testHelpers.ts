import { Page, Locator, expect } from "@playwright/test";

/**
 * Wait for an element to be visible with better error messaging
 */
export async function waitForVisible(
  locator: Locator,
  timeout = 10000,
  description = "element"
): Promise<void> {
  await expect(locator).toBeVisible({ timeout });
}

/**
 * Wait for an element to be hidden
 */
export async function waitForHidden(
  locator: Locator,
  timeout = 10000
): Promise<void> {
  await expect(locator).toBeHidden({ timeout });
}

/**
 * Click with retry for flaky elements
 */
export async function clickWithRetry(
  locator: Locator,
  retries = 3,
  delay = 500
): Promise<void> {
  for (let i = 0; i < retries; i++) {
    try {
      await locator.click({ timeout: 5000 });
      return;
    } catch (e) {
      if (i === retries - 1) throw e;
      await new Promise(r => setTimeout(r, delay));
    }
  }
}

/**
 * Fill input with retry
 */
export async function fillWithRetry(
  locator: Locator,
  value: string,
  retries = 3,
  delay = 500
): Promise<void> {
  for (let i = 0; i < retries; i++) {
    try {
      await locator.fill(value);
      return;
    } catch (e) {
      if (i === retries - 1) throw e;
      await new Promise(r => setTimeout(r, delay));
    }
  }
}

/**
 * Wait for network idle after action
 */
export async function waitForNetworkIdle(page: Page, timeout = 5000): Promise<void> {
  await page.waitForLoadState("networkidle", { timeout });
}

/**
 * Generate unique test data
 */
export function uniqueText(prefix: string): string {
  return `${prefix} ${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Wait for modal to open
 */
export async function waitForModal(
  page: Page,
  headingText: string | RegExp,
  timeout = 10000
): Promise<void> {
  await expect(page.getByRole("heading", { name: headingText })).toBeVisible({ timeout });
}

/**
 * Wait for modal to close
 */
export async function waitForModalClose(
  page: Page,
  headingText: string | RegExp,
  timeout = 10000
): Promise<void> {
  await expect(page.getByRole("heading", { name: headingText })).toBeHidden({ timeout });
}

/**
 * Safe navigation with cookie consent check
 */
export async function safeGoto(page: Page, url: string): Promise<void> {
  await page.goto(url, { waitUntil: "domcontentloaded" });
  // Ensure cookie consent is in localStorage
  await page.evaluate(() => {
    if (!localStorage.getItem("cookie-consent")) {
      localStorage.setItem("cookie-consent", JSON.stringify({
        necessary: true,
        preferences: true,
        analytics: true,
        marketing: true,
        timestamp: Date.now(),
        version: "1.0"
      }));
    }
  });
}

/**
 * Wait for toast notification
 */
export async function waitForToast(page: Page, timeout = 5000): Promise<Locator> {
  const toast = page.getByTestId(/toast|notification/i).first();
  await expect(toast).toBeVisible({ timeout });
  return toast;
}

/**
 * Close toast if present
 */
export async function closeToastIfPresent(page: Page): Promise<void> {
  const closeBtn = page.getByTestId(/toast-close|notification-close/i).first();
  if (await closeBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
    await closeBtn.click();
  }
}

/**
 * Check if we're on the expected page
 */
export async function expectPageUrl(page: Page, urlPattern: string | RegExp): Promise<void> {
  await expect(page).toHaveURL(urlPattern);
}

/**
 * Wait for table/list to load data
 */
export async function waitForTableData(page: Page, rowSelector = "tbody tr"): Promise<void> {
  await expect(page.locator(rowSelector).first()).toBeVisible({ timeout: 10000 });
}

/**
 * Take screenshot on failure helper
 */
export async function screenshotOnFailure(page: Page, testName: string): Promise<void> {
  await page.screenshot({ path: `test-results/${testName}-failure.png`, fullPage: true });
}