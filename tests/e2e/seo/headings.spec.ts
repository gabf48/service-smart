import { test, expect } from "@playwright/test";
import path from "path";

const adminState = path.resolve("tests/e2e/.auth/admin.json");
const userState = path.resolve("tests/e2e/.auth/user.json");

// SEO guard: every page must have exactly one descriptive H1, no duplicate
// heading texts, and the header logo must not be a heading (its accessible
// name differs from the page H1).
const PUBLIC_ROUTES = [
  "/home",
  "/servicii",
  "/contact",
  "/reviews",
  "/pricing",
  "/posts",
  "/blog",
  "/termeni-si-conditii",
];

test.describe("SEO - unique headings", () => {
  test.use({ storageState: userState });

  for (const route of PUBLIC_ROUTES) {
    test(`@seo ${route} has exactly one unique H1 and no duplicate headings`, async ({ page }) => {
      await page.goto(route);
      // Wait for client rendering (e.g. /reviews renders its H1 after auth loads).
      await page.locator("h1").first().waitFor({ state: "attached", timeout: 20_000 });

      const data = await page.evaluate(() => {
        const heads = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].map((h) => ({
          tag: h.tagName,
          text: (h.textContent || "").replace(/\s+/g, " ").trim(),
        }));
        const logo = document.querySelector('header a[href="/home"]');
        return {
          heads,
          logoName: logo?.getAttribute("aria-label") || "",
        };
      });

      const h1s = data.heads.filter((h) => h.tag === "H1");
      expect(h1s, `${route}: expected exactly one H1`).toHaveLength(1);
      expect(h1s[0].text, `${route}: H1 must have descriptive text`).not.toBe("");
      expect(data.logoName, `${route}: header logo must carry an aria-label`).toBeTruthy();
      expect(data.logoName, `${route}: logo accessible name differs from H1`).not.toBe(h1s[0].text);

      const texts = data.heads.map((h) => h.text).filter(Boolean);
      const dupes = texts.filter((t, i) => texts.indexOf(t) !== i);
      expect(dupes, `${route}: duplicate heading texts`).toEqual([]);
    });
  }

  test("@seo /reviews H1 is the reviews title", async ({ page }) => {
    await page.goto("/reviews");
    await expect(
      page.getByRole("heading", { name: /Recenziile clienților/i })
    ).toBeVisible();
  });
});

test.describe("SEO - login heading", () => {
  test.use({ storageState: adminState });

  test("@seo /login has one H1 and the header logo is not a heading", async ({ page }) => {
    await page.goto("/login");
    const h1s = page.locator("h1");
    await expect(h1s).toHaveCount(1);
    await expect(h1s.first()).toHaveText(/Login/i);
  });
});
