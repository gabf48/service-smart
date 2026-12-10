import { test, expect } from "@playwright/test";
import path from "path";

const adminState = path.resolve("tests/e2e/.auth/admin.json");
const userState = path.resolve("tests/e2e/.auth/user.json");

const MOCK_RESPONSE = {
  query: "memorie DDR4",
  results: [
    {
      shopId: "hedonia",
      shopName: "Hedonia",
      title: "Memorie Kingston Fury Beast, 16GB DDR4, 3200MHz CL16",
      price: 515,
      url: "https://hedonia.ro/memorie-kingston-fury-beast-16gb-ddr4-3200mhz-cl16",
    },
    {
      shopId: "hedonia",
      shopName: "Hedonia",
      title: "Memorie Laptop Sodimm, Samsung, 16GB DDR4 3200",
      price: 450,
      url: "https://hedonia.ro/memorie-laptop-sodimm-samsung-16gb-ddr4-2rx8",
    },
    {
      shopId: "olx",
      shopName: "OLX",
      title: "Memorie RAM 16GB DDR4 Pret Fix",
      price: 297,
      url: "https://www.olx.ro/d/oferta/memorie-ram-16gb-ddr4-ID123.html",
    },
  ],
  shops: [
    { id: "mediagalaxy", name: "Media Galaxy", status: "ok", count: 0 },
    { id: "hedonia", name: "Hedonia", status: "ok", count: 2 },
    { id: "olx", name: "OLX", status: "ok", count: 1 },
  ],
  shortcuts: [
    { id: "emag", name: "eMAG", url: "https://www.emag.ro/search/memorie%20DDR4" },
    { id: "altex", name: "Altex", url: "https://www.altex.ro/cauta/memorie%20DDR4" },
  ],
  cached: false,
};

test.describe("Caută componente (admin)", () => {
  test.use({ storageState: adminState });

  test.beforeEach(async ({ page }) => {
    await page.route("**/api/cauta-componente*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(MOCK_RESPONSE),
      });
    });
  });

  test("admin sees nav link and can search with sorted compact results", async ({ page }) => {
    await page.goto("/cauta-componente");

    await expect(page.getByRole("heading", { name: /Caută componente/i })).toBeVisible();
    await expect(page.getByTestId("cauta-componente-nav-link")).toBeVisible();

    await page.getByTestId("cauta-componente-input").fill("memorie DDR4");
    await page.getByTestId("cauta-componente-submit").click();

    const rows = page.getByTestId("cauta-componente-row");
    await expect(rows).toHaveCount(3);
    await expect(rows.first()).toContainText("515");

    // Sort by ascending price: cheapest (OLX, 297) first.
    await page.getByTestId("cauta-componente-sort").selectOption("price-asc");
    await expect(rows.first()).toContainText("297");

    // Shop filter chip narrows to Hedonia only.
    await page.getByTestId("cauta-componente-shop-hedonia").click();
    await expect(rows).toHaveCount(2);

    // Shortcut links point to prefilled searches on shops without adapters.
    const shortcut = page.getByTestId("cauta-componente-shortcut").first();
    await expect(shortcut).toHaveAttribute("href", /emag\.ro\/search\/memorie/);
  });
});

test.describe("Caută componente (user normal)", () => {
  test.use({ storageState: userState });

  test("nav link hidden and page redirects away", async ({ page }) => {
    await page.goto("/home");
    await expect(page.getByTestId("cauta-componente-nav-link")).toHaveCount(0);

    await page.goto("/cauta-componente");
    await expect(page).not.toHaveURL(/cauta-componente/, { timeout: 10_000 });
  });
});
