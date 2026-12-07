import { test, expect } from "@playwright/test";
import { cleanupPlaywrightReviews } from "../utils/testReviewCleanup";
import path from "path";
import { waitForVisible, clickWithRetry, fillWithRetry, uniqueText } from "./admin.fixture";

test.describe("Guest reviews", () => {
  test("@regression @guest guest can open review modal", async ({ page }) => {
    await page.goto("/reviews");

    await clickWithRetry(page.getByTestId("reviews-open-modal"));

    await waitForVisible(page.getByTestId("review-modal"));
    await waitForVisible(page.getByTestId("review-modal-title"));
  });

test.beforeAll(async () => {
  await cleanupPlaywrightReviews("PW");
});

test.afterAll(async () => {
  await cleanupPlaywrightReviews("PW");
});

  test("@regression @guest guest sees validation for empty review", async ({ page }) => {
    await page.goto("/reviews");

    await clickWithRetry(page.getByTestId("reviews-open-modal"));

    await waitForVisible(page.getByTestId("review-submit"));
    await expect(page.getByTestId("review-submit")).toBeDisabled();
    await waitForVisible(page.getByTestId("review-comment-helper"));
    await expect(page.getByTestId("review-comment-helper")).toContainText("obligatoriu");
  });

  test("@regression @guest guest can change rating", async ({ page }) => {
    await page.goto("/reviews");

    await clickWithRetry(page.getByTestId("reviews-open-modal"));

    await clickWithRetry(page.getByTestId("review-star-3"));
    await waitForVisible(page.getByTestId("review-rating-value"));
    await expect(page.getByTestId("review-rating-value")).toContainText("3/5");

    await clickWithRetry(page.getByTestId("review-star-5"));
    await expect(page.getByTestId("review-rating-value")).toContainText("5/5");
  });

  test("@smoke @guest guest can submit review", async ({ page }) => {
    const name = uniqueText("Playwright Guest");
    const comment = uniqueText("Automated guest review");

    await page.goto("/reviews");

    await clickWithRetry(page.getByTestId("reviews-open-modal"));

    await clickWithRetry(page.getByTestId("review-star-5"));
    await fillWithRetry(page.getByTestId("review-input-name"), name);
    await fillWithRetry(page.getByTestId("review-input-comment"), comment);

    await waitForVisible(page.getByTestId("review-submit"));
    await expect(page.getByTestId("review-submit")).toBeEnabled();

    await clickWithRetry(page.getByTestId("review-submit"));

    await expect(page.getByTestId("review-modal")).not.toBeVisible();
    await waitForVisible(page.getByTestId("reviews-page-notice"));
    await expect(page.getByTestId("reviews-page-notice-text")).toContainText("Mulțumim");
  });

  test("@regression @guest guest can submit with default rating (no star click)", async ({ page }) => {
  await page.goto("/reviews");

  await clickWithRetry(page.getByTestId("reviews-open-modal"));

  await waitForVisible(page.getByTestId("review-rating-value"));
  await expect(page.getByTestId("review-rating-value")).toContainText("5/5");

  await fillWithRetry(page.getByTestId("review-input-name"), "Playwright Guest");
  await fillWithRetry(page.getByTestId("review-input-comment"), "Test comment");

  await waitForVisible(page.getByTestId("review-submit"));
  await expect(page.getByTestId("review-submit")).toBeEnabled();
});

  test("@regression @guest guest can close review modal", async ({ page }) => {
    await page.goto("/reviews");

    await clickWithRetry(page.getByTestId("reviews-open-modal"));
    await waitForVisible(page.getByTestId("review-modal"));

    await clickWithRetry(page.getByTestId("review-modal-close"));

    await expect(page.getByTestId("review-modal")).toHaveCount(0);
  });

  test("@regression @guest guest can update comment counter", async ({ page }) => {
    await page.goto("/reviews");

    await clickWithRetry(page.getByTestId("reviews-open-modal"));

    await fillWithRetry(page.getByTestId("review-input-comment"), "abcde");

    await waitForVisible(page.getByTestId("review-comment-counter"));
    await expect(page.getByTestId("review-comment-counter")).toContainText("5/");
  });

  test("@regression @guest guest can upload and remove image preview", async ({ page }) => {
    const imagePath = path.resolve("tests/fixtures/test-image.jpg");

    await page.goto("/reviews");

    await clickWithRetry(page.getByTestId("reviews-open-modal"));

    await page.getByTestId("review-input-files").setInputFiles(imagePath);

    await waitForVisible(page.getByTestId("review-files-previews"));
    await expect(page.getByTestId("review-preview-item")).toHaveCount(1);

    await clickWithRetry(page.getByTestId("review-preview-remove"));

    await expect(page.getByTestId("review-preview-item")).toHaveCount(0);
  });


test("@regression @guest guest cannot exceed max files", async ({ page }) => {
  await page.goto("/reviews");
  await clickWithRetry(page.getByTestId("reviews-open-modal"));

  const files = [
    path.resolve("tests/fixtures/test-image-1.jpg"),
    path.resolve("tests/fixtures/test-image-2.jpg"),
    path.resolve("tests/fixtures/test-image-3.jpg"),
    path.resolve("tests/fixtures/test-image-4.jpg"),
    path.resolve("tests/fixtures/test-image-5.jpg"),
    path.resolve("tests/fixtures/test-image-1.jpg"),
    path.resolve("tests/fixtures/test-image-2.jpg"),
  ];

  await page.getByTestId("review-input-files").setInputFiles(files);

  const previews = page.getByTestId("review-preview-item");
  const count = await previews.count();

  // aplicația ta are limită MAX_FILES = 5
  expect(count).toBeLessThanOrEqual(5);
});

test("@regression @guest guest can preview multiple images", async ({ page }) => {
  await page.goto("/reviews");
  await clickWithRetry(page.getByTestId("reviews-open-modal"));

  await page.getByTestId("review-input-files").setInputFiles([
    path.resolve("tests/fixtures/test-image-1.jpg"),
    path.resolve("tests/fixtures/test-image-2.jpg"),
  ]);

  await expect(page.getByTestId("review-preview-item")).toHaveCount(2);
});

});