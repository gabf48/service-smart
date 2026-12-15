import { test, expect, waitForVisible, clickWithRetry, fillWithRetry, uniqueText } from "./user.fixture";
import { cleanupReviewsByEmail } from "../utils/testReviewCleanup";
import { getUserCredentials } from "../setup/authEnv";
import path from "path";

// Serial: two tests submit a review as the same logged-in user, and the API
// anti-spam check allows max 1 review / 10 min / email. Each submitting test
// deletes this account's previous reviews first (see cleanupReviewsByEmail).
test.describe.serial("Logged user reviews", () => {
  test("@regression @user logged user can open review modal", async ({ page }) => {
    await page.goto("/reviews");
    await waitForVisible(page.getByTestId("reviews-page"));

    await clickWithRetry(page.getByTestId("reviews-open-modal"));

    await waitForVisible(page.getByTestId("review-modal"));
    await waitForVisible(page.getByTestId("review-modal-title"));
  });

  test("@smoke @user logged user sees locked name", async ({ page }) => {
    await page.goto("/reviews");
    await waitForVisible(page.getByTestId("reviews-page"));

    // Reload to ensure Supabase session cookies are sent and session is restored
    await page.reload({ waitUntil: "networkidle" });
    await waitForVisible(page.getByTestId("reviews-page"));

    // Wait for user session to be fully loaded - logout button appears when user is authenticated
    await waitForVisible(page.getByTestId("logout-button"), 20000);

    await clickWithRetry(page.getByTestId("reviews-open-modal"));

    const nameInput = page.getByTestId("review-input-name");

    await waitForVisible(nameInput);
    // Wait for auth to be fully loaded - input becomes disabled when isLogged=true
    // This happens before computedLockedName is populated from user metadata
    await expect(nameInput).toBeDisabled({ timeout: 15000 });
    // Then verify it has the locked name value
    await expect(nameInput).not.toHaveValue("", { timeout: 10000 });
  });

  test("@regression @user logged user sees submit disabled before valid comment", async ({ page }) => {
    await page.goto("/reviews");
    await waitForVisible(page.getByTestId("reviews-page"));

    await clickWithRetry(page.getByTestId("reviews-open-modal"));

    await waitForVisible(page.getByTestId("review-submit"));
    await expect(page.getByTestId("review-submit")).toBeDisabled();
    await waitForVisible(page.getByTestId("review-comment-helper"));
    await expect(page.getByTestId("review-comment-helper")).toContainText("obligatoriu");
  });

  test("@regression @user logged user can select rating", async ({ page }) => {
    await page.goto("/reviews");
    await waitForVisible(page.getByTestId("reviews-page"));

    await clickWithRetry(page.getByTestId("reviews-open-modal"));
    await waitForVisible(page.getByTestId("review-star-4"));

    await clickWithRetry(page.getByTestId("review-star-4"));

    await waitForVisible(page.getByTestId("review-rating-value"));
    await expect(page.getByTestId("review-rating-value")).toContainText("4/5");
  });

  test("@regression @user logged user can submit review", async ({ page }) => {
    await cleanupReviewsByEmail(getUserCredentials().email);
    const comment = uniqueText("PW logged user review");

    await page.goto("/reviews");
    await waitForVisible(page.getByTestId("reviews-page"));

    await clickWithRetry(page.getByTestId("reviews-open-modal"));

    await waitForVisible(page.getByTestId("review-modal"));
    await waitForVisible(page.getByTestId("review-modal-title"));
    await waitForVisible(page.getByTestId("review-star-5"));

    await clickWithRetry(page.getByTestId("review-star-5"));
    await fillWithRetry(page.getByTestId("review-input-comment"), comment);

    await waitForVisible(page.getByTestId("review-submit"));
    await expect(page.getByTestId("review-submit")).toBeEnabled();
    await clickWithRetry(page.getByTestId("review-submit"));

    await expect(page.getByTestId("review-modal")).toHaveCount(0);
    await waitForVisible(page.getByTestId("reviews-page-notice"));
    await expect(page.getByTestId("reviews-page-notice-text")).toContainText("Mulțumim");
  });

  test("@regression @user logged user can upload and remove image preview", async ({ page }) => {
    const imagePath = path.resolve("tests/fixtures/test-image.jpg");

    await page.goto("/reviews");
    await waitForVisible(page.getByTestId("reviews-page"));

    await clickWithRetry(page.getByTestId("reviews-open-modal"));

    await page.getByTestId("review-input-files").setInputFiles(imagePath);

    await waitForVisible(page.getByTestId("review-files-previews"));
    await expect(page.getByTestId("review-preview-item")).toHaveCount(1);

    await clickWithRetry(page.getByTestId("review-preview-remove"));

    await expect(page.getByTestId("review-preview-item")).toHaveCount(0);
  });

  test("@regression @user logged user can close page notice", async ({ page }) => {
    await cleanupReviewsByEmail(getUserCredentials().email);
    const comment = uniqueText("PW notice close review");

    await page.goto("/reviews");
    await waitForVisible(page.getByTestId("reviews-page"));

    await clickWithRetry(page.getByTestId("reviews-open-modal"));

    await waitForVisible(page.getByTestId("review-modal"));
    await waitForVisible(page.getByTestId("review-star-5"));

    await clickWithRetry(page.getByTestId("review-star-5"));
    await fillWithRetry(page.getByTestId("review-input-comment"), comment);

    await waitForVisible(page.getByTestId("review-submit"));
    await expect(page.getByTestId("review-submit")).toBeEnabled();
    await clickWithRetry(page.getByTestId("review-submit"));

    await waitForVisible(page.getByTestId("reviews-page-notice"));

    await clickWithRetry(page.getByTestId("reviews-page-notice-close"));

    await expect(page.getByTestId("reviews-page-notice")).toHaveCount(0);
  });

  test("@regression @user logged user can close review modal", async ({ page }) => {
    await page.goto("/reviews");
    await waitForVisible(page.getByTestId("reviews-page"));

    await clickWithRetry(page.getByTestId("reviews-open-modal"));
    await waitForVisible(page.getByTestId("review-modal"));

    await clickWithRetry(page.getByTestId("review-modal-close"));

    await expect(page.getByTestId("review-modal")).toHaveCount(0);
  });

  test("@regression @user logged user can preview multiple images", async ({ page }) => {
    const file1 = path.resolve("tests/fixtures/test-image-1.jpg");
    const file2 = path.resolve("tests/fixtures/test-image-2.jpg");

    await page.goto("/reviews");
    await waitForVisible(page.getByTestId("reviews-page"));

    await clickWithRetry(page.getByTestId("reviews-open-modal"));

    await page.getByTestId("review-input-files").setInputFiles([file1, file2]);

    await expect(page.getByTestId("review-preview-item")).toHaveCount(2);
  });
});