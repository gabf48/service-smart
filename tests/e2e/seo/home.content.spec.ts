import { test, expect } from "@playwright/test";

// Regression guard for the SEO content-depth fix on /home (was ~154 words):
// the page must keep substantial visible copy, a FAQ section and
// FAQPage + Review/AggregateRating JSON-LD schema.
test.describe("SEO - Home content depth", () => {
  test("@seo home page has enough visible content", async ({ page }) => {
    await page.goto("/home");

    const main = page.locator("main");
    await expect(main).toBeVisible();

    // textContent (not innerText): FAQ answers live in closed <details>, so
    // innerText would exclude ~180 words that are still in the DOM/indexable.
    const wordCount = await main.evaluate((el) => {
      const text = (el as HTMLElement).textContent || "";
      return text.split(/\s+/).filter(Boolean).length;
    });
    expect(wordCount).toBeGreaterThan(450);
  });

  test("@seo home page has process steps, testimonials and FAQ", async ({ page }) => {
    await page.goto("/home");

    // "Cum lucrăm" process section (4 steps)
    await expect(page.getByRole("heading", { name: "Cum lucrăm" })).toBeVisible();
    await expect(page.getByText("Diagnostic și estimare")).toBeVisible();
    await expect(page.getByText("Testare și predare")).toBeVisible();

    // Testimonials section
    await expect(page.getByRole("heading", { name: "Ce spun clienții" })).toBeVisible();

    // FAQ section with at least 5 questions
    await expect(page.getByRole("heading", { name: "Întrebări frecvente" })).toBeVisible();
    const questions = page.locator("summary");
    expect(await questions.count()).toBeGreaterThanOrEqual(5);
  });

  test("@seo home page exposes FAQPage and rating schema", async ({ page }) => {
    await page.goto("/home");

    const schemas = await page.evaluate(() => {
      return Array.from(
        document.querySelectorAll('script[type="application/ld+json"]')
      ).map((s) => s.textContent || "");
    });
    const joined = schemas.join("\n");

    expect(joined).toContain("FAQPage");
    expect(joined).toContain("AggregateRating");
  });
});
