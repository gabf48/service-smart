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
      image: "https://example.com/kingston.jpg",
      category: "Memorie RAM",
    },
    {
      shopId: "hedonia",
      shopName: "Hedonia",
      title: "Memorie Laptop Sodimm, Samsung, 16GB DDR4 3200",
      price: 450,
      url: "https://hedonia.ro/memorie-laptop-sodimm-samsung-16gb-ddr4-2rx8",
      image: "https://example.com/samsung.jpg",
      category: "Memorie RAM",
    },
    {
      shopId: "olx",
      shopName: "OLX",
      title: "Memorie RAM 16GB DDR4 Pret Fix",
      price: 297,
      url: "https://www.olx.ro/d/oferta/memorie-ram-16gb-ddr4-ID123.html",
      image: "https://example.com/olx-ram.jpg",
      category: "Memorie RAM",
    },
  ],
  shops: [
    { id: "mediagalaxy", name: "Media Galaxy", status: "ok", count: 0 },
    { id: "hedonia", name: "Hedonia", status: "ok", count: 2 },
    { id: "olx", name: "OLX", status: "ok", count: 1 },
    { id: "itdirect", name: "IT Direct", status: "ok", count: 0 },
    { id: "accesorii-laptop", name: "Accesorii-Laptop.ro", status: "ok", count: 0 },
    { id: "qwertykey", name: "QwertyKey", status: "ok", count: 0 },
  ],
  cached: false,
};

test.describe("Caută componente (admin)", () => {
  test.use({ storageState: adminState });

  test.beforeEach(async ({ page }) => {
    // Serve a valid 1x1 GIF for product thumbnails (example.com is unreachable).
    const gif = Buffer.from("R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==", "base64");
    await page.route("https://example.com/**", (route) =>
      route.fulfill({ status: 200, contentType: "image/gif", body: gif })
    );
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
    // Admin nav items live in a hover dropdown
    await page.getByRole("button", { name: /Admin/ }).hover();
    await expect(page.getByTestId("cauta-componente-nav-link")).toBeVisible();
    await page.mouse.move(0, 0);

    await page.getByTestId("cauta-componente-input").fill("memorie DDR4");
    await page.getByTestId("cauta-componente-submit").click();

    const rows = page.getByTestId("cauta-componente-row");
    await expect(rows).toHaveCount(3);

    // Default sort is lowest price first (OLX, 297).
    await expect(rows.first()).toContainText("297");

    // Sorting by descending price puts the most expensive (515) first.
    await page.getByTestId("cauta-componente-sort").selectOption("price-desc");
    await expect(rows.first()).toContainText("515");
    await page.getByTestId("cauta-componente-sort").selectOption("price-asc");

    // Shop filter chip narrows to Hedonia only.
    await page.getByTestId("cauta-componente-shop-hedonia").click();
    await expect(rows).toHaveCount(2);

    // Product thumbnail, category tag and searched-term highlight are shown.
    await expect(rows.first().locator("img")).toBeVisible();
    await expect(rows.first().getByTestId("cauta-componente-category")).toHaveText("Memorie RAM");
    await expect(rows.first().locator("mark").first()).toContainText(/Memorie|DDR4/i);

    // Price range filter: max 460 keeps only the 450 Hedonia result.
    await page.getByTestId("cauta-componente-price-max").fill("460");
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText("450");
  });

  test("spinner is visible while results load", async ({ page }) => {
    await page.route("**/api/cauta-componente*", async (route) => {
      await new Promise((r) => setTimeout(r, 1500));
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(MOCK_RESPONSE),
      });
    });

    await page.goto("/cauta-componente");
    await page.getByTestId("cauta-componente-input").fill("memorie DDR4");
    await page.getByTestId("cauta-componente-submit").click();

    await expect(page.getByTestId("cauta-componente-loading")).toBeVisible();
    await expect(page.getByTestId("cauta-componente-row")).toHaveCount(3);
  });

  test("query from URL ?q= is prefilled and searched automatically", async ({ page }) => {
    await page.goto("/cauta-componente?q=memorie%20DDR4");

    await expect(page.getByTestId("cauta-componente-input")).toHaveValue("memorie DDR4");
    await expect(page.getByTestId("cauta-componente-row")).toHaveCount(3);
    await expect(page.getByTestId("cauta-componente-row").first()).toContainText("297");
  });

  test("zero-results state is shown when nothing matches", async ({ page }) => {
    await page.route("**/api/cauta-componente*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          query: "xyzqqw",
          results: [],
          shops: MOCK_RESPONSE.shops.map((s) => ({ ...s, count: 0 })),
          cached: false,
        }),
      });
    });

    await page.goto("/cauta-componente");
    await page.getByTestId("cauta-componente-input").fill("xyzqqw");
    await page.getByTestId("cauta-componente-submit").click();

    await expect(page.getByText(/Niciun rezultat/)).toBeVisible();
    await expect(page.getByTestId("cauta-componente-row")).toHaveCount(0);
  });

  test("price-min filter keeps only results at or above the minimum", async ({ page }) => {
    await page.goto("/cauta-componente");
    await page.getByTestId("cauta-componente-input").fill("memorie DDR4");
    await page.getByTestId("cauta-componente-submit").click();

    const rows = page.getByTestId("cauta-componente-row");
    await expect(rows).toHaveCount(3);

    await page.getByTestId("cauta-componente-price-min").fill("500");
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText("515");
  });

  test("API rejects too-short queries with 400 (real route)", async ({ request }) => {
    const res = await request.get("/api/cauta-componente?q=a");
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/2 și 100/);
  });
});

test.describe("Caută componente API (fără autentificare)", () => {
  test("anonymous API calls are rejected with 403 (real route)", async ({ request }) => {
    const res = await request.get("/api/cauta-componente?q=memorie%20DDR4");
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.error).toBeTruthy();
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
