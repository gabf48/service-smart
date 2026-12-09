import { test, expect, waitForVisible, waitForHidden, clickWithRetry, fillWithRetry, uniqueText, waitForNetworkIdle, waitForTableData } from "./admin.fixture";
import { createReviewViaUi } from "../utils/createReviewViaUi";
import { cleanupPlaywrightReviews } from "../utils/testReviewCleanup";
import path from "path";

// Serial: tests create PW reviews in the shared DB and beforeAll/afterAll
// cleanup deletes PW% rows. In parallel, one worker's afterAll cleanup can
// delete another worker's just-created review ("Rezultate: 0" in search).
test.describe.serial("Admin reviews moderation", () => {
  test("@smoke @admin admin can open reviews dashboard", async ({ page }) => {
    await page.goto("/dashboard/admin/reviews");

    await waitForVisible(page.getByTestId("admin-reviews-page"));
    await waitForVisible(page.getByTestId("admin-reviews-header"));
  });

  test.beforeAll(async () => {
  await cleanupPlaywrightReviews("PW");
});

test.afterAll(async () => {
  await cleanupPlaywrightReviews("PW");
});

  test("@regression @admin admin can switch tabs", async ({ page }) => {
    await page.goto("/dashboard/admin/reviews");

    const approvedTab = page.getByTestId("admin-reviews-tab-approved");
    const pendingTab = page.getByTestId("admin-reviews-tab-pending");

    await waitForVisible(approvedTab);
    await waitForVisible(pendingTab);

    await clickWithRetry(approvedTab);
    await clickWithRetry(pendingTab);
  });

  test("@regression @admin admin can approve newly created review", async ({ browser, page }) => {
    const guestContext = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const guestPage = await guestContext.newPage();

    const reviewComment = uniqueText("PW review approve");

    await createReviewViaUi(guestPage, {
      name: uniqueText("PW Approve"),
      comment: reviewComment,
      rating: 5,
    });

    await guestContext.close();

    await page.goto("/dashboard/admin/reviews");
    await clickWithRetry(page.getByTestId("admin-reviews-tab-pending"));
    await waitForNetworkIdle(page);
    await waitForTableData(page, '[data-testid="admin-review-card"]');

    // Search for the review by its unique comment to find it across pagination
    await fillWithRetry(page.getByTestId("admin-reviews-search"), reviewComment);
    await waitForNetworkIdle(page);
    await waitForTableData(page, '[data-testid="admin-review-card"]');

    const card = page.getByTestId("admin-review-card").filter({
      hasText: reviewComment,
    });

    await waitForVisible(card, 15000);

    await clickWithRetry(card.getByTestId("admin-review-approve"));

    await waitForVisible(page.getByTestId("admin-reviews-toast"));

    await clickWithRetry(page.getByTestId("admin-reviews-tab-approved"));
    await waitForNetworkIdle(page);
    await waitForTableData(page, '[data-testid="admin-review-card"]');

    const approvedCard = page.getByTestId("admin-review-card").filter({
      hasText: reviewComment,
    });

    await waitForVisible(approvedCard, 15000);
  });

  test("@regression @admin admin can reject newly created review", async ({ browser, page }) => {
    const guestContext = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const guestPage = await guestContext.newPage();

    const reviewComment = uniqueText("PW review reject");

    await createReviewViaUi(guestPage, {
      name: uniqueText("PW Reject"),
      comment: reviewComment,
      rating: 4,
    });

    await guestContext.close();

    await page.goto("/dashboard/admin/reviews");
    await clickWithRetry(page.getByTestId("admin-reviews-tab-pending"));
    await waitForNetworkIdle(page);
    await waitForTableData(page, '[data-testid="admin-review-card"]');

    // Search for the review by its unique comment to find it across pagination
    await fillWithRetry(page.getByTestId("admin-reviews-search"), reviewComment);
    await waitForNetworkIdle(page);
    await waitForTableData(page, '[data-testid="admin-review-card"]');

    const card = page.getByTestId("admin-review-card").filter({
      hasText: reviewComment,
    });

    await waitForVisible(card, 15000);

    await clickWithRetry(card.getByTestId("admin-review-reject"));

    await waitForVisible(page.getByTestId("confirm-delete-modal"));
    await clickWithRetry(page.getByTestId("confirm-delete-confirm"));

    await waitForVisible(page.getByTestId("admin-reviews-toast"));
    await expect(
      page.getByTestId("admin-review-card").filter({ hasText: reviewComment })
    ).toHaveCount(0);
  });

  test("@regression @admin admin can cancel reject modal", async ({ browser, page }) => {
    const guestContext = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const guestPage = await guestContext.newPage();

    const reviewComment = uniqueText("PW review cancel reject");

    await createReviewViaUi(guestPage, {
      name: uniqueText("PW Cancel"),
      comment: reviewComment,
      rating: 3,
    });

    await guestContext.close();

    await page.goto("/dashboard/admin/reviews");
    await clickWithRetry(page.getByTestId("admin-reviews-tab-pending"));
    await waitForNetworkIdle(page);
    await waitForTableData(page, '[data-testid="admin-review-card"]');

    // Search for the review by its unique comment to find it across pagination
    await fillWithRetry(page.getByTestId("admin-reviews-search"), reviewComment);
    await waitForNetworkIdle(page);
    await waitForTableData(page, '[data-testid="admin-review-card"]');

    const card = page.getByTestId("admin-review-card").filter({
      hasText: reviewComment,
    });

    await waitForVisible(card, 15000);

    await clickWithRetry(card.getByTestId("admin-review-reject"));

    await waitForVisible(page.getByTestId("confirm-delete-modal"));

    await clickWithRetry(page.getByTestId("confirm-delete-cancel"));

    await waitForHidden(page.getByTestId("confirm-delete-modal"));
    await waitForVisible(card, 15000);
  });

  test("@regression @admin admin can filter by rating", async ({ page }) => {
    await page.goto("/dashboard/admin/reviews");

    await page.getByTestId("admin-reviews-rating-filter").selectOption("5");

    await expect(page.getByTestId("admin-reviews-rating-filter")).toHaveValue("5");
  });

  test("@regression @admin admin can sort reviews", async ({ page }) => {
    await page.goto("/dashboard/admin/reviews");

    await page.getByTestId("admin-reviews-sort").selectOption("rating_desc");

    await expect(page.getByTestId("admin-reviews-sort")).toHaveValue("rating_desc");
  });

  test("@regression @admin admin can search reviews", async ({ page }) => {
    await page.goto("/dashboard/admin/reviews");

    await page.getByTestId("admin-reviews-search").fill("PW");

    await expect(page.getByTestId("admin-reviews-search")).toHaveValue("PW");
  });

  test("@regression @admin admin can clear search", async ({ page }) => {
    await page.goto("/dashboard/admin/reviews");

    await page.getByTestId("admin-reviews-search").fill("PW");
    await expect(page.getByTestId("admin-reviews-search")).toHaveValue("PW");

    await page.getByTestId("admin-reviews-search").fill("");
    await expect(page.getByTestId("admin-reviews-search")).toHaveValue("");
  });

  test("@regression @admin admin can export csv", async ({ page }) => {
    await page.goto("/dashboard/admin/reviews");

    const downloadPromise = page.waitForEvent("download");
    await page.getByTestId("admin-reviews-export-csv").click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toContain(".csv");
  });

test("@regression @admin admin can preview attachment", async ({ browser, page }) => {
  const guestContext = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
  const guestPage = await guestContext.newPage();

  const reviewComment = uniqueText("PW attachment preview");
  const file = path.resolve("tests/fixtures/test-image-1.jpg");

  await createReviewViaUi(guestPage, {
    name: uniqueText("PW Attachment"),
    comment: reviewComment,
    rating: 5,
    files: [file],
  });

  await guestContext.close();

  await page.goto("/dashboard/admin/reviews");
  await clickWithRetry(page.getByTestId("admin-reviews-tab-pending"));
  await waitForNetworkIdle(page);
  await waitForTableData(page, '[data-testid="admin-review-card"]');

  // Search for the review by its unique comment to find it across pagination
  await fillWithRetry(page.getByTestId("admin-reviews-search"), reviewComment);
  await waitForNetworkIdle(page);
  await waitForTableData(page, '[data-testid="admin-review-card"]');

  const card = page.getByTestId("admin-review-card").filter({
    hasText: reviewComment,
  });

  await waitForVisible(card, 15000);

  await clickWithRetry(card.getByTestId("admin-review-attachment").first());

  await waitForVisible(page.getByTestId("admin-attachment-preview-modal"));
  await waitForVisible(page.getByTestId("admin-attachment-preview-image"));

  await clickWithRetry(page.getByTestId("admin-attachment-preview-close"));

  await waitForHidden(page.getByTestId("admin-attachment-preview-modal"));
});

  test("@regression @admin admin can close toast", async ({ browser, page }) => {
    const guestContext = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const guestPage = await guestContext.newPage();

    const reviewComment = uniqueText("PW review toast");

    await createReviewViaUi(guestPage, {
      name: uniqueText("PW Toast"),
      comment: reviewComment,
      rating: 5,
    });

    await guestContext.close();

    await page.goto("/dashboard/admin/reviews");
    await clickWithRetry(page.getByTestId("admin-reviews-tab-pending"));
    await waitForNetworkIdle(page);
    await waitForTableData(page, '[data-testid="admin-review-card"]');

    // Search for the review by its unique comment to find it across pagination
    await fillWithRetry(page.getByTestId("admin-reviews-search"), reviewComment);
    await waitForNetworkIdle(page);
    await waitForTableData(page, '[data-testid="admin-review-card"]');

    const card = page.getByTestId("admin-review-card").filter({
      hasText: reviewComment,
    });

    await waitForVisible(card, 15000);

    await clickWithRetry(card.getByTestId("admin-review-approve"));

    await waitForVisible(page.getByTestId("admin-reviews-toast"));

    await clickWithRetry(page.getByTestId("admin-reviews-toast-close"));

    await expect(page.getByTestId("admin-reviews-toast")).toHaveCount(0);
  });

  test("@regression @admin admin can select and clear selection", async ({ browser, page }) => {
  const guestContext = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
  const guestPage = await guestContext.newPage();

  const reviewComment = uniqueText("PW select clear");

  await createReviewViaUi(guestPage, {
    name: uniqueText("PW Select"),
    comment: reviewComment,
    rating: 5,
  });

  await guestContext.close();

  await page.goto("/dashboard/admin/reviews");
  await clickWithRetry(page.getByTestId("admin-reviews-tab-pending"));
  await waitForNetworkIdle(page);
  await waitForTableData(page, '[data-testid="admin-review-card"]');

  // Search for the review by its unique comment to find it across pagination
  await fillWithRetry(page.getByTestId("admin-reviews-search"), reviewComment);
  await waitForNetworkIdle(page);
  await waitForTableData(page, '[data-testid="admin-review-card"]');

  const card = page.getByTestId("admin-review-card").filter({ hasText: reviewComment });
  await waitForVisible(card, 15000);

  const checkbox = card.getByTestId("admin-review-checkbox");
  await clickWithRetry(checkbox);

  await clickWithRetry(page.getByTestId("admin-reviews-clear-selection"));

  await expect(checkbox).not.toBeChecked();
});

  test("@regression @admin admin can bulk approve selected reviews", async ({ browser, page }) => {
    const guestContext = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const guestPage = await guestContext.newPage();

    const reviewComment1 = uniqueText("PW bulk approve 1");
    const reviewComment2 = uniqueText("PW bulk approve 2");

    await createReviewViaUi(guestPage, {
      name: uniqueText("PW Bulk 1"),
      comment: reviewComment1,
      rating: 5,
    });

    await createReviewViaUi(guestPage, {
      name: uniqueText("PW Bulk 2"),
      comment: reviewComment2,
      rating: 5,
    });

    await guestContext.close();

    await page.goto("/dashboard/admin/reviews");
    await clickWithRetry(page.getByTestId("admin-reviews-tab-pending"));
    await waitForNetworkIdle(page);
    await waitForTableData(page, '[data-testid="admin-review-card"]');

    // Search for both reviews by common prefix
    await fillWithRetry(page.getByTestId("admin-reviews-search"), "PW bulk approve");
    await waitForNetworkIdle(page);
    await waitForTableData(page, '[data-testid="admin-review-card"]');

    const card1 = page.getByTestId("admin-review-card").filter({ hasText: reviewComment1 });
    const card2 = page.getByTestId("admin-review-card").filter({ hasText: reviewComment2 });

    await waitForVisible(card1, 15000);
    await waitForVisible(card2, 15000);

    await clickWithRetry(card1.getByTestId("admin-review-checkbox"));
    await clickWithRetry(card2.getByTestId("admin-review-checkbox"));

    await clickWithRetry(page.getByTestId("admin-reviews-bulk-approve"));

    await waitForVisible(page.getByTestId("admin-reviews-toast"));
  });

  test("@regression @admin admin can bulk delete selected reviews", async ({ browser, page }) => {
  const guestContext = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
  const guestPage = await guestContext.newPage();

  const reviewComment = uniqueText("PW bulk delete");

  await createReviewViaUi(guestPage, {
    name: uniqueText("PW Bulk Delete"),
    comment: reviewComment,
    rating: 4,
  });

  await guestContext.close();

  await page.goto("/dashboard/admin/reviews");
  await clickWithRetry(page.getByTestId("admin-reviews-tab-pending"));
  await waitForNetworkIdle(page);
  await waitForTableData(page, '[data-testid="admin-review-card"]');

  // Search for the review by its unique comment to find it across pagination
  await fillWithRetry(page.getByTestId("admin-reviews-search"), reviewComment);
  await waitForNetworkIdle(page);
  await waitForTableData(page, '[data-testid="admin-review-card"]');

  const card = page.getByTestId("admin-review-card").filter({ hasText: reviewComment });

  await waitForVisible(card, 15000);

  await clickWithRetry(card.getByTestId("admin-review-checkbox"));

  await clickWithRetry(page.getByTestId("admin-reviews-bulk-delete"));

  await waitForVisible(page.getByTestId("admin-reviews-toast"));

  await expect(
    page.getByTestId("admin-review-card").filter({ hasText: reviewComment })
  ).toHaveCount(0);
});

 test("@regression @admin admin pagination works", async ({ browser, page }) => {
  const guestContext = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
  const guestPage = await guestContext.newPage();

  const base = uniqueText("PW pagination");

  for (let i = 1; i <= 7; i++) {
    await createReviewViaUi(guestPage, {
      name: uniqueText(`PW Pagination ${i}`),
      comment: `${base} ${i}`,
      rating: 5,
    });
  }

  await guestContext.close();

  await page.goto("/dashboard/admin/reviews");
  await clickWithRetry(page.getByTestId("admin-reviews-tab-pending"));
  await waitForNetworkIdle(page);
  await waitForTableData(page, '[data-testid="admin-review-card"]');

  await waitForVisible(page.getByTestId("admin-reviews-pagination"));

  const currentBefore = await page.getByTestId("admin-pagination-current").textContent();
  const nextBtn = page.getByTestId("admin-pagination-next");

  await expect(nextBtn).toBeEnabled();
  await clickWithRetry(nextBtn);

  const currentAfter = await page.getByTestId("admin-pagination-current").textContent();

  expect(currentAfter).not.toBe(currentBefore);
});

  test("@regression @admin admin pagination buttons state is correct", async ({ browser, page }) => {
  const guestContext = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
  const guestPage = await guestContext.newPage();

  const base = uniqueText("PW pagination state");

  for (let i = 1; i <= 7; i++) {
    await createReviewViaUi(guestPage, {
      name: uniqueText(`PW Pagination State ${i}`),
      comment: `${base} ${i}`,
      rating: 4,
    });
  }

  await guestContext.close();

  await page.goto("/dashboard/admin/reviews");
  await clickWithRetry(page.getByTestId("admin-reviews-tab-pending"));
  await waitForNetworkIdle(page);
  await waitForTableData(page, '[data-testid="admin-review-card"]');

  await waitForVisible(page.getByTestId("admin-reviews-pagination"));

  await expect(page.getByTestId("admin-pagination-prev")).toBeDisabled();
  await expect(page.getByTestId("admin-pagination-next")).toBeEnabled();

  await clickWithRetry(page.getByTestId("admin-pagination-next"));

  await expect(page.getByTestId("admin-pagination-prev")).toBeEnabled();
});

  test("@regression @admin admin can move approved review back to pending", async ({ browser, page }) => {
  const guestContext = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
  const guestPage = await guestContext.newPage();

  const reviewComment = uniqueText("PW move to pending");

  await createReviewViaUi(guestPage, {
    name: uniqueText("PW Move"),
    comment: reviewComment,
    rating: 5,
  });

  await guestContext.close();

  await page.goto("/dashboard/admin/reviews");
  await clickWithRetry(page.getByTestId("admin-reviews-tab-pending"));
  await waitForNetworkIdle(page);
  await waitForTableData(page, '[data-testid="admin-review-card"]');

  // Search for the review by its unique comment to find it across pagination
  await fillWithRetry(page.getByTestId("admin-reviews-search"), reviewComment);
  await waitForNetworkIdle(page);
  await waitForTableData(page, '[data-testid="admin-review-card"]');

  const pendingCard = page.getByTestId("admin-review-card").filter({ hasText: reviewComment });
  await waitForVisible(pendingCard, 15000);

  await clickWithRetry(pendingCard.getByTestId("admin-review-approve"));
  await waitForVisible(page.getByTestId("admin-reviews-toast"));

  await clickWithRetry(page.getByTestId("admin-reviews-tab-approved"));
  await waitForNetworkIdle(page);
  await waitForTableData(page, '[data-testid="admin-review-card"]');

  // Search in approved tab as well
  await fillWithRetry(page.getByTestId("admin-reviews-search"), reviewComment);
  await waitForNetworkIdle(page);
  await waitForTableData(page, '[data-testid="admin-review-card"]');

  const approvedCard = page.getByTestId("admin-review-card").filter({ hasText: reviewComment });
  await waitForVisible(approvedCard, 15000);

  await clickWithRetry(approvedCard.getByTestId("admin-review-move-pending"));
  await waitForVisible(page.getByTestId("admin-reviews-toast"));

  await clickWithRetry(page.getByTestId("admin-reviews-tab-pending"));
  await waitForNetworkIdle(page);
  await waitForTableData(page, '[data-testid="admin-review-card"]');

  // Search again in pending tab
  await fillWithRetry(page.getByTestId("admin-reviews-search"), reviewComment);
  await waitForNetworkIdle(page);
  await waitForTableData(page, '[data-testid="admin-review-card"]');

  await waitForVisible(page.getByTestId("admin-review-card").filter({ hasText: reviewComment }), 15000);
});

test("@regression @admin admin can select all visible and clear selection", async ({ browser, page }) => {
  const guestContext = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
  const guestPage = await guestContext.newPage();

  const reviewComment1 = uniqueText("PW select page 1");
  const reviewComment2 = uniqueText("PW select page 2");

  await createReviewViaUi(guestPage, {
    name: uniqueText("PW Select Page 1"),
    comment: reviewComment1,
    rating: 5,
  });

  await createReviewViaUi(guestPage, {
    name: uniqueText("PW Select Page 2"),
    comment: reviewComment2,
    rating: 4,
  });

  await guestContext.close();

  await page.goto("/dashboard/admin/reviews");
  await clickWithRetry(page.getByTestId("admin-reviews-tab-pending"));
  await waitForNetworkIdle(page);
  await waitForTableData(page, '[data-testid="admin-review-card"]');

  // Search for the reviews by common prefix
  await fillWithRetry(page.getByTestId("admin-reviews-search"), "PW select page");
  await waitForNetworkIdle(page);
  await waitForTableData(page, '[data-testid="admin-review-card"]');

  await waitForVisible(page.getByTestId("admin-review-card").filter({ hasText: reviewComment1 }), 15000);
  await waitForVisible(page.getByTestId("admin-review-card").filter({ hasText: reviewComment2 }), 15000);

  await clickWithRetry(page.getByTestId("admin-reviews-select-page"));

  const checkboxes = page.getByTestId("admin-review-checkbox");
  await expect(checkboxes.first()).toBeChecked();

  await clickWithRetry(page.getByTestId("admin-reviews-clear-selection"));
  await expect(checkboxes.first()).not.toBeChecked();
});

test("@regression @admin admin can reset filters", async ({ page }) => {
  await page.goto("/dashboard/admin/reviews");

  await page.getByTestId("admin-reviews-search").fill("PW");
  await page.getByTestId("admin-reviews-rating-filter").selectOption("5");
  await page.getByTestId("admin-reviews-sort").selectOption("rating_desc");

  // reset manual (clear search + set rating all + set newest)
  await page.getByTestId("admin-reviews-search").fill("");
  await page.getByTestId("admin-reviews-rating-filter").selectOption("all");
  await page.getByTestId("admin-reviews-sort").selectOption("newest");

  await expect(page.getByTestId("admin-reviews-search")).toHaveValue("");
  await expect(page.getByTestId("admin-reviews-rating-filter")).toHaveValue("all");
  await expect(page.getByTestId("admin-reviews-sort")).toHaveValue("newest");
});
});