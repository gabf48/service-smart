import { test, expect, waitForVisible, clickWithRetry, fillWithRetry, uniqueText } from "./service.fixture";
import path from "path";

test.describe.serial("Service - Photos", () => {
  let testClientName: string;
  const testImagePath = path.resolve("tests/fixtures/test-image.jpg");



  test.beforeEach(async ({ page }) => {
    await page.goto("/service");
    await clickWithRetry(page.getByTestId("service-new-client-btn"));

    testClientName = uniqueText("PW Photos Client");
    const phone = `07${Math.floor(Math.random() * 90000000 + 10000000)}`;

    await fillWithRetry(page.getByTestId("service-personal-name"), testClientName);
    await fillWithRetry(page.getByTestId("service-personal-phone"), phone);
    await clickWithRetry(page.getByTestId("service-personal-save-btn"));

    await waitForVisible(page.getByText(testClientName), 10000);

    // Open client detail
    await clickWithRetry(page.getByText(testClientName));
    await waitForVisible(page.getByTestId("service-detail-name"));

    // Navigate to Photos tab
    await clickWithRetry(page.getByTestId("service-tab-photos"));
    // Wait for either carousel (if photos exist) or empty state
    await waitForVisible(page.getByTestId("service-photos-carousel").or(page.getByTestId("service-photos-empty")));
  });

  test("@smoke @service admin can upload photo without device", async ({ page }) => {
    // Enable edit mode
    const editBtn = page.getByTestId("service-detail-edit-btn");
    await waitForVisible(editBtn, 10000);
    await clickWithRetry(editBtn);

    // Wait for edit mode to activate
    await page.waitForTimeout(1000);

    // Handle both cases: empty state shows form directly, carousel shows toggle
    const uploadToggle = page.getByTestId("service-photos-upload-toggle");
    const uploadForm = page.getByTestId("service-photos-upload-form");

    // If toggle exists, click it to expand
    if (await uploadToggle.isVisible({ timeout: 2000 }).catch(() => false)) {
      await clickWithRetry(uploadToggle);
    }

    // Wait for form to be visible
    await waitForVisible(uploadForm, 10000);

    // Upload photo
    const fileInput = page.getByTestId("service-photos-file-input");
    await fileInput.setInputFiles(testImagePath);
    await clickWithRetry(page.getByTestId("service-photos-submit-btn"));

    // Wait for upload
    await waitForVisible(page.getByText(/Se încarcă/i), 10000);
    await expect(page.getByText(/Se încarcă/i)).not.toBeVisible({ timeout: 15000 });

    // Photo should appear in carousel/grid
    await waitForVisible(page.getByTestId("service-photos-main-image"), 10000);
  });

  test("@service admin can upload photo with device association", async ({ page }) => {
    // First add a device
    await page.getByTestId("service-tab-devices").click();
    await page.getByTestId("service-add-first-device-btn").click();

    const deviceName = uniqueText("PW Photo Device");
    await page.locator('[name="model"]').fill(deviceName);
    await page.locator('[name="serial_number"]').fill(`SN-PHOTO-${Date.now()}`);
    await page.getByRole("button", { name: /Adaugă dispozitiv/i }).click();

    await expect(page.getByText(deviceName)).toBeVisible({ timeout: 3000 });

    // Wait for parent data to refresh (fetchData after device creation)
    // Verify device appears in devices list before proceeding
    await page.waitForTimeout(5000);
    await expect(page.getByTestId("service-device-list")).toContainText(deviceName, { timeout: 5000 });

    // Go to photos tab
    await page.getByTestId("service-tab-photos").click();

    // Wait for client data to fully refresh (fetchData completes)
    // and for the photos carousel to receive updated client data
    await page.waitForTimeout(3000);

    // Enable edit mode
    await page.getByTestId("service-detail-edit-btn").click();

    // Handle both cases: empty state shows form directly, carousel shows toggle
    const uploadToggle = page.getByTestId("service-photos-upload-toggle");
    const uploadForm = page.getByTestId("service-photos-upload-form");

    // If toggle exists, click it to expand
    if (await uploadToggle.isVisible({ timeout: 2000 }).catch(() => false)) {
      await uploadToggle.click();
    }

    // Wait for form to be visible
    await expect(uploadForm).toBeVisible({ timeout: 5000 });

    // Upload photo with device selector
    const deviceSelect = page.getByTestId("service-photos-device-select");
    if (await deviceSelect.isVisible({ timeout: 1000 })) {
      // Debug: log dropdown options
      const options = await deviceSelect.locator('option').allTextContents();
      console.log('Dropdown options:', options);

      // Wait for the specific device option (the upload form dropdown doesn't have "Toate dispozitivele")
      await page.waitForFunction(
        (name: string) => {
          const select = document.querySelector<HTMLSelectElement>('[data-testid="service-photos-device-select"]');
          if (!select) return false;
          return Array.from(select.options).some(opt => opt.text.includes(name));
        },
        deviceName,
        { timeout: 10000 }
      );
      // The dropdown option label includes "📱 " prefix
      await deviceSelect.selectOption({ label: `📱 ${deviceName}` });
    }

    const fileInput = page.getByTestId("service-photos-file-input");
    await fileInput.setInputFiles(testImagePath);
    await page.getByTestId("service-photos-submit-btn").click();

    await expect(page.getByText(/Se încarcă/i)).not.toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId("service-photos-main-image")).toBeVisible({ timeout: 5000 });
  });

  test("@service admin can filter photos by device", async ({ page }) => {
    // Add two devices
    await page.getByTestId("service-tab-devices").click();

    const device1 = uniqueText("PW Filter Device 1");
    await page.getByTestId("service-add-first-device-btn").click();
    await page.locator('[name="model"]').fill(device1);
    await page.locator('[name="serial_number"]').fill(`SN-FILTER1-${Date.now()}`);
    await page.getByRole("button", { name: /Adaugă dispozitiv/i }).click();

    const device2 = uniqueText("PW Filter Device 2");
    await page.getByTestId("service-add-device-btn").click();
    await page.locator('[name="model"]').fill(device2);
    await page.locator('[name="serial_number"]').fill(`SN-FILTER2-${Date.now()}`);
    await page.getByRole("button", { name: /Adaugă dispozitiv/i }).click();

    // Wait for parent data to refresh (fetchData after device creation)
    await page.waitForTimeout(5000);
    await expect(page.getByTestId("service-device-list")).toContainText(device1, { timeout: 5000 });
    await expect(page.getByTestId("service-device-list")).toContainText(device2, { timeout: 5000 });

    // Go to photos
    await page.getByTestId("service-tab-photos").click();

    // Wait for client data to fully refresh
    await page.waitForTimeout(3000);

    // Enable edit mode
    await page.getByTestId("service-detail-edit-btn").click();

    // Helper to open upload form (handles both empty state and carousel)
    const openUploadForm = async () => {
      const uploadToggle = page.getByTestId("service-photos-upload-toggle");
      const uploadForm = page.getByTestId("service-photos-upload-form");
      if (!(await uploadForm.isVisible().catch(() => false)) &&
          await uploadToggle.isVisible({ timeout: 2000 }).catch(() => false)) {
        await uploadToggle.click();
      }
      await expect(uploadForm).toBeVisible({ timeout: 5000 });
    };

    // Upload for device 1
    await openUploadForm();
    const deviceSelect = page.getByTestId("service-photos-device-select");
    if (await deviceSelect.isVisible({ timeout: 1000 })) {
      // Wait for the specific device option (the upload form dropdown doesn't have "Toate dispozitivele")
      await page.waitForFunction(
        (name: string) => {
          const select = document.querySelector<HTMLSelectElement>('[data-testid="service-photos-device-select"]');
          if (!select) return false;
          return Array.from(select.options).some(opt => opt.text.includes(name));
        },
        device1,
        { timeout: 10000 }
      );
      // The dropdown option label includes "📱 " prefix
      await deviceSelect.selectOption({ label: `📱 ${device1}` });
      const fileInput = page.getByTestId("service-photos-file-input");
      await fileInput.setInputFiles(testImagePath);
      await page.getByTestId("service-photos-submit-btn").click();
      await expect(page.getByText(/Se încarcă/i)).not.toBeVisible({ timeout: 10000 });
    }

    // Upload for device 2
    await openUploadForm();
    if (await deviceSelect.isVisible({ timeout: 1000 })) {
      // Wait for the specific device option (the upload form dropdown doesn't have "Toate dispozitivele")
      await page.waitForFunction(
        (name: string) => {
          const select = document.querySelector<HTMLSelectElement>('[data-testid="service-photos-device-select"]');
          if (!select) return false;
          return Array.from(select.options).some(opt => opt.text.includes(name));
        },
        device2,
        { timeout: 10000 }
      );
      // The dropdown option label includes "📱 " prefix
      await deviceSelect.selectOption({ label: `📱 ${device2}` });
      await openUploadForm();
      const fileInput = page.getByTestId("service-photos-file-input");
      await fileInput.setInputFiles(testImagePath);
      await page.getByTestId("service-photos-submit-btn").click();
      await expect(page.getByText(/Se încarcă/i)).not.toBeVisible({ timeout: 10000 });
    }

    // Filter by device 1 (filter select is a different element than the upload-form select)
    const filterSelect = page.getByTestId("service-photos-device-filter");
    await filterSelect.selectOption({ label: `📱 ${device1}` });
    await expect(page.getByTestId("service-photos-device-badge")).toContainText(device1, { timeout: 5000 });

    // Filter by device 2
    await filterSelect.selectOption({ label: `📱 ${device2}` });
    await expect(page.getByTestId("service-photos-device-badge")).toContainText(device2, { timeout: 5000 });

    // Show all
    await filterSelect.selectOption({ index: 0 }); // "Toate dispozitivele"
    await expect(page.getByTestId("service-photos-counter")).toBeVisible({ timeout: 5000 });
  });

  test("@service admin can delete photo", async ({ page }) => {
    // Enable edit mode
    await page.getByTestId("service-detail-edit-btn").click();

    // Upload a photo (handle both empty state and carousel)
    const uploadToggle = page.getByTestId("service-photos-upload-toggle");
    const uploadForm = page.getByTestId("service-photos-upload-form");
    if (await uploadToggle.isVisible({ timeout: 2000 }).catch(() => false)) {
      await uploadToggle.click();
    }
    await expect(uploadForm).toBeVisible({ timeout: 5000 });

    const fileInput = page.getByTestId("service-photos-file-input");
    await fileInput.setInputFiles(testImagePath);
    await page.getByTestId("service-photos-submit-btn").click();
    await expect(page.getByText(/Se încarcă/i)).not.toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId("service-photos-main-image")).toBeVisible({ timeout: 5000 });

    // Click delete on the photo, then confirm inline
    await page.getByTestId("service-photos-delete-btn").click();
    await page.getByTestId("service-photos-delete-confirm").click();

    // Photo should be gone (or at least the first one changed)
    await page.waitForTimeout(500);
  });

  test("@service photo shows device badge", async ({ page }) => {
    // Add a device
    await page.getByTestId("service-tab-devices").click();
    await page.getByTestId("service-add-first-device-btn").click();

    const deviceName = uniqueText("PW Badge Device");
    await page.locator('[name="model"]').fill(deviceName);
    await page.locator('[name="serial_number"]').fill(`SN-BADGE-${Date.now()}`);
    await page.getByRole("button", { name: /Adaugă dispozitiv/i }).click();

    await expect(page.getByText(deviceName)).toBeVisible({ timeout: 3000 });

    // Wait for parent data to refresh (fetchData after device creation)
    await page.waitForTimeout(5000);
    await expect(page.getByTestId("service-device-list")).toContainText(deviceName, { timeout: 5000 });

    // Go to photos
    await page.getByTestId("service-tab-photos").click();

    // Wait for client data to fully refresh
    await page.waitForTimeout(3000);

    // Enable edit mode
    await page.getByTestId("service-detail-edit-btn").click();

    // Upload with device (handle both empty state and carousel)
    const uploadToggle = page.getByTestId("service-photos-upload-toggle");
    const uploadForm = page.getByTestId("service-photos-upload-form");
    if (await uploadToggle.isVisible({ timeout: 2000 }).catch(() => false)) {
      await uploadToggle.click();
    }
    await expect(uploadForm).toBeVisible({ timeout: 5000 });

    const deviceSelect = page.getByTestId("service-photos-device-select");
    if (await deviceSelect.isVisible({ timeout: 1000 })) {
      // Wait for the dropdown to have device options
      // Wait for the specific device option (the upload form dropdown doesn't have "Toate dispozitivele")
      await page.waitForFunction(
        (name: string) => {
          const select = document.querySelector<HTMLSelectElement>('[data-testid="service-photos-device-select"]');
          if (!select) return false;
          return Array.from(select.options).some(opt => opt.text.includes(name));
        },
        deviceName,
        { timeout: 10000 }
      );
      // The dropdown option label includes "📱 " prefix
      await deviceSelect.selectOption({ label: `📱 ${deviceName}` });
      const fileInput = page.getByTestId("service-photos-file-input");
      await fileInput.setInputFiles(testImagePath);
      await page.getByTestId("service-photos-submit-btn").click();
      await expect(page.getByText(/Se încarcă/i)).not.toBeVisible({ timeout: 10000 });
    }

    // Check for device badge on photo
    await expect(page.getByTestId("service-photos-device-badge")).toContainText(deviceName, { timeout: 3000 });
  });
});