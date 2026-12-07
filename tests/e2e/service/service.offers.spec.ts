import { test, expect, waitForVisible, clickWithRetry, fillWithRetry, uniqueText } from "./service.fixture";
import { cleanupPlaywrightService } from "../utils/testServiceCleanup";

test.describe("Service - Offers / Parts", () => {
  let testClientName: string;

  test.beforeAll(async () => {
    await cleanupPlaywrightService("PW");
  });

  test.afterAll(async () => {
    await cleanupPlaywrightService("PW");
  });

  test.beforeEach(async ({ page }) => {
    await page.goto("/service");
    await clickWithRetry(page.getByTestId("service-new-client-btn"));

    testClientName = uniqueText("PW Offers Client");
    const phone = `07${Math.floor(Math.random() * 90000000 + 10000000)}`;

    await fillWithRetry(page.getByTestId("service-personal-name"), testClientName);
    await fillWithRetry(page.getByTestId("service-personal-phone"), phone);
    await clickWithRetry(page.getByTestId("service-personal-save-btn"));

    await waitForVisible(page.getByText(testClientName), 10000);

    // Open client detail
    await clickWithRetry(page.getByText(testClientName));
    await waitForVisible(page.getByTestId("service-detail-name"));

    // Navigate to Offers tab
    await clickWithRetry(page.getByTestId("service-tab-offers"));
    // Wait for either offers list (if offers exist) or empty state
    await waitForVisible(page.getByTestId("service-offers-list").or(page.getByTestId("service-offers-empty")));
  });

  test("@smoke @service offers tab shows empty state when no offers", async ({ page }) => {
    // Should show empty state with message
    await expect(page.getByTestId("service-offers-empty")).toBeVisible();
    await expect(page.getByText(/Nicio ofertă/i)).toBeVisible();
  });

  test("@service offers tab can be navigated", async ({ page }) => {
    // Just verify we can navigate to the offers tab
    await expect(page.getByTestId("service-tab-offers")).toBeVisible();
    await page.getByTestId("service-tab-offers").click();
    await expect(page.getByTestId("service-offers-list").or(page.getByTestId("service-offers-empty"))).toBeVisible();
  });

  // Note: Adding offers is done from device search results, not from the offers tab directly.
  // The empty state says: "Pornește o căutare dintr-un device sau folosește butonul „Salvează la client” din rezultatele căutării."
  // So add/edit/delete tests would require first searching for parts from a device.
  // These tests are skipped for now.
});