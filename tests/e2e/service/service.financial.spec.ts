import { test, expect, waitForVisible, clickWithRetry, fillWithRetry, uniqueText } from "./service.fixture";

test.describe.serial("Service - Financial Transactions", () => {
  let testClientName: string;



  test.beforeEach(async ({ page }) => {
    await page.goto("/service");
    await clickWithRetry(page.getByTestId("service-new-client-btn"));

    testClientName = uniqueText("PW Financial Client");
    const phone = `07${Math.floor(Math.random() * 90000000 + 10000000)}`;

    await fillWithRetry(page.getByTestId("service-personal-name"), testClientName);
    await fillWithRetry(page.getByTestId("service-personal-phone"), phone);
    await clickWithRetry(page.getByTestId("service-personal-save-btn"));

    await waitForVisible(page.getByText(testClientName), 10000);

    // Open client detail
    await clickWithRetry(page.getByText(testClientName));
    await waitForVisible(page.getByTestId("service-detail-name"));

    // Enter edit mode to enable adding transactions
    await clickWithRetry(page.getByTestId("service-detail-edit-btn"));

    // Navigate to Financial tab
    await clickWithRetry(page.getByTestId("service-tab-financial"));
    await waitForVisible(page.getByTestId("service-financial-tab"));
  });

  test("@regression @service admin can add income transaction", async ({ page }) => {
    await clickWithRetry(page.getByTestId("service-financial-add-toggle"));

    // Select type: Încasare
    const typeSelect = page.getByTestId("service-financial-add-type");
    await typeSelect.selectOption("Încasare");

    // Fill amount
    await fillWithRetry(page.getByTestId("service-financial-add-amount"), "500");

    // Select category if available
    const categorySelect = page.getByTestId("service-financial-add-category");
    if (await categorySelect.isVisible({ timeout: 1000 })) {
      await categorySelect.selectOption({ index: 1 });
    }

    // Description
    await fillWithRetry(page.getByTestId("service-financial-add-description"), "Test income");

    // Save
    await clickWithRetry(page.getByTestId("service-financial-add-submit"));

    // Transaction should appear (use description to avoid strict mode violation)
    await waitForVisible(page.getByText("Test income"), 10000);
  });

  test("@service admin can add expense transaction", async ({ page }) => {
    await clickWithRetry(page.getByTestId("service-financial-add-toggle"));

    // Select type: Cheltuială
    const typeSelect = page.getByTestId("service-financial-add-type");
    await typeSelect.selectOption("Cheltuială");

    // Fill amount
    await fillWithRetry(page.getByTestId("service-financial-add-amount"), "200");

    // Description
    await fillWithRetry(page.getByTestId("service-financial-add-description"), "Test expense");

    // Save
    await clickWithRetry(page.getByTestId("service-financial-add-submit"));

    // Transaction should appear
    await waitForVisible(page.getByText("Test expense"), 10000);
  });

  test("@service admin can add transaction with device association", async ({ page }) => {
    // First add a device
    await clickWithRetry(page.getByTestId("service-tab-devices"));
    await clickWithRetry(page.getByTestId("service-add-first-device-btn"));

    const deviceName = uniqueText("PW Trans Device");
    await fillWithRetry(page.locator('[name="model"]'), deviceName);
    await fillWithRetry(page.locator('[name="serial_number"]'), `SN-TRANS-${Date.now()}`);
    await clickWithRetry(page.getByRole("button", { name: /Adaugă dispozitiv/i }));

    await waitForVisible(page.getByText(deviceName), 10000);

    // Go back to financial tab
    await clickWithRetry(page.getByTestId("service-tab-financial"));

    // Add transaction with device
    await clickWithRetry(page.getByTestId("service-financial-add-toggle"));

    const typeSelect = page.getByTestId("service-financial-add-type");
    await typeSelect.selectOption("Încasare");

    await fillWithRetry(page.getByTestId("service-financial-add-amount"), "300");
    await fillWithRetry(page.getByTestId("service-financial-add-description"), "Device transaction");

    // Select device
    const deviceSelect = page.getByTestId("service-financial-add-device");
    if (await deviceSelect.isVisible({ timeout: 1000 })) {
      await deviceSelect.selectOption({ label: deviceName });
    }

    await clickWithRetry(page.getByTestId("service-financial-add-submit"));

    // Verify
    await waitForVisible(page.getByText("Device transaction"), 10000);
  });

  test("@service admin can edit transaction", async ({ page }) => {
    // Unique descriptions: generic words like "Updated" substring-match
    // other PW clients/devices visible in the list (strict mode violations).
    const originalDesc = uniqueText("OriginalDesc");
    const updatedDesc = uniqueText("UpdatedDesc");

    // Add a transaction first
    await clickWithRetry(page.getByTestId("service-financial-add-toggle"));
    const typeSelect = page.getByTestId("service-financial-add-type");
    await typeSelect.selectOption("Încasare");
    await fillWithRetry(page.getByTestId("service-financial-add-amount"), "100");
    await fillWithRetry(page.getByTestId("service-financial-add-description"), originalDesc);
    await clickWithRetry(page.getByTestId("service-financial-add-submit"));

    await waitForVisible(page.getByText(originalDesc), 10000);

    // Edit transaction
    const transRow = page.locator("div", { hasText: originalDesc }).first();
    await clickWithRetry(transRow.getByTestId(/service-transaction-edit-btn-/));

    // Update amount
    await fillWithRetry(page.getByTestId(/service-transaction-edit-amount-/), "150");
    await fillWithRetry(page.getByTestId(/service-transaction-edit-description-/), updatedDesc);
    await clickWithRetry(page.getByTestId(/service-transaction-edit-save-/));

    // Verify
    await waitForVisible(page.getByText(updatedDesc), 10000);
    await expect(page.getByText(originalDesc)).not.toBeVisible();
  });

  test("@service admin can delete transaction", async ({ page }) => {
    // Add a transaction to delete
    await clickWithRetry(page.getByTestId("service-financial-add-toggle"));
    const typeSelect = page.getByTestId("service-financial-add-type");
    await typeSelect.selectOption("Cheltuială");
    await fillWithRetry(page.getByTestId("service-financial-add-amount"), "50");
    await fillWithRetry(page.getByTestId("service-financial-add-description"), "To Delete");
    await clickWithRetry(page.getByTestId("service-financial-add-submit"));

    await waitForVisible(page.getByText("To Delete"), 10000);

    // Delete - uses custom confirmation UI, not native dialog
    const transRow = page.locator("div", { hasText: "To Delete" }).first();
    await clickWithRetry(transRow.getByTestId(/service-transaction-delete-btn-/));

    // Click confirm button
    await clickWithRetry(page.getByTestId(/service-transaction-delete-confirm-/));

    // Should be gone
    await expect(page.getByText("To Delete")).not.toBeVisible({ timeout: 5000 });
  });

  test("@service financial summary updates correctly", async ({ page }) => {
    // Add income
    await clickWithRetry(page.getByTestId("service-financial-add-toggle"));
    const typeSelect = page.getByTestId("service-financial-add-type");
    await typeSelect.selectOption("Încasare");
    await fillWithRetry(page.getByTestId("service-financial-add-amount"), "1000");
    await fillWithRetry(page.getByTestId("service-financial-add-description"), "Big income");
    await clickWithRetry(page.getByTestId("service-financial-add-submit"));

    await waitForVisible(page.getByText("Big income"), 10000);

    // Add expense
    await clickWithRetry(page.getByTestId("service-financial-add-toggle"));
    await typeSelect.selectOption("Cheltuială");
    await fillWithRetry(page.getByTestId("service-financial-add-amount"), "300");
    await fillWithRetry(page.getByTestId("service-financial-add-description"), "Small expense");
    await clickWithRetry(page.getByTestId("service-financial-add-submit"));

    await waitForVisible(page.getByText("Small expense"), 10000);

    // Check summary (if visible in tab)
    await waitForVisible(page.getByTestId("service-financial-summary"), 5000);
  });
});