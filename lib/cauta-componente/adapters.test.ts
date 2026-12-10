import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parsePriceRo,
  parseMediaGalaxy,
  parseHedonia,
  parseOlx,
} from "./adapters";
import type { ComponentShop } from "./shops";
import { classifyCategory, filterRelevantResults } from "./relevance";

const shop = (id: string, name: string): ComponentShop => ({
  id,
  name,
  buildSearchUrl: () => "https://example.com/",
});

test("parsePriceRo handles Romanian formats", () => {
  assert.equal(parsePriceRo("2.399,99 lei"), 2399.99);
  assert.equal(parsePriceRo("71,00 lei"), 71);
  assert.equal(parsePriceRo("20.00 Lei"), 20);
  assert.equal(parsePriceRo("1 299 lei"), 1299);
  assert.equal(parsePriceRo("1299 lei"), 1299);
  assert.equal(parsePriceRo("1.299 lei"), 1299);
  assert.equal(parsePriceRo("Gratuit"), 0);
  assert.equal(parsePriceRo("229,00 lei Fără TVA: 229,00 lei"), 229);
  assert.equal(parsePriceRo("2.399 ,99 lei"), 2399.99); // Spartacus split-span format
  assert.equal(parsePriceRo("fără preț"), null);
  assert.equal(parsePriceRo(null), null);
});

test("parseMediaGalaxy extracts title from link img alt, real price from .current-price", () => {
  const html = `
    <div class="product-card">
      <button><img alt="Add to Wishlist" /></button>
      <a class="product-card-link" href="/ro/memorie-kingston-fury-16gb-ddr4-p12345.html">
        <img src="https://media-cdn.mediagalaxy.ro/kingston.jpg" alt="Memorie desktop KINGSTON Fury Beast, 16GB DDR4" title="Memorie desktop KINGSTON Fury Beast, 16GB DDR4" />
      </a>
      <span class="lowest-installment-price">71,00 lei / luna</span>
      <div class="current-price"><span class="price-main">899</span><span class="price-decimal">,99 lei</span></div>
    </div>`;
  const results = parseMediaGalaxy(html, shop("mediagalaxy", "Media Galaxy"));
  assert.equal(results.length, 1);
  assert.equal(results[0].title, "Memorie desktop KINGSTON Fury Beast, 16GB DDR4");
  assert.equal(results[0].price, 899.99);
  assert.equal(results[0].url, "https://www.mediagalaxy.ro/ro/memorie-kingston-fury-16gb-ddr4-p12345.html");
  assert.equal(results[0].image, "https://media-cdn.mediagalaxy.ro/kingston.jpg");
  assert.equal(results[0].category, "Memorie RAM");
});

test("parseHedonia extracts from .name a and .price", () => {
  const html = `
    <div class="product-layout">
      <div class="image"><a href="https://hedonia.ro/memorie-notebook-crucial-8gb-ddr4"><img src="https://hedonia.ro/image/cache/crucial-8gb.jpg" /></a></div>
      <div class="name"><a href="https://hedonia.ro/memorie-notebook-crucial-8gb-ddr4">Memorie notebook Crucial 8GB DDR4</a></div>
      <div class="price">229,00 lei <span>Fără TVA: 229,00 lei</span></div>
    </div>`;
  const results = parseHedonia(html, shop("hedonia", "Hedonia"));
  assert.equal(results.length, 1);
  assert.equal(results[0].price, 229);
  assert.match(results[0].url, /hedonia\.ro\/memorie-notebook-crucial-8gb-ddr4$/);
  assert.equal(results[0].image, "https://hedonia.ro/image/cache/crucial-8gb.jpg");
  assert.equal(results[0].category, "Memorie RAM");
});

test("parseOlx extracts ad title, price and url", () => {
  const html = `
    <div data-testid="l-card" data-cy="l-card">
      <a href="/d/oferta/kit-ram-ddr4-16gb-IDl9Y3x.html">
        <img src="data:image/gif;base64,placeholder" srcset="https://ireland.apollo.olx-cdn.com/ram.jpg 320w" />
        <h6>Kit RAM DDR4 16GB 3200MHz</h6>
        <span data-testid="ad-price">650 lei</span>
      </a>
    </div>`;
  const results = parseOlx(html, shop("olx", "OLX"));
  assert.equal(results.length, 1);
  assert.equal(results[0].price, 650);
  assert.match(results[0].url, /olx\.ro\/d\/oferta\/kit-ram-ddr4-16gb-IDl9Y3x\.html$/);
  assert.equal(results[0].image, "https://ireland.apollo.olx-cdn.com/ram.jpg");
  assert.equal(results[0].category, "Memorie RAM");
});

test("classifyCategory guesses component categories from titles", () => {
  assert.equal(classifyCategory("Memorie Kingston 16GB DDR4"), "Memorie RAM");
  assert.equal(classifyCategory("Tastatura laptop HP Pavilion 15"), "Tastatură");
  assert.equal(classifyCategory("Display LAPTOP Lenovo IdeaPad 3 15.6 FHD"), "Display");
  assert.equal(classifyCategory("Baterie laptop Dell Inspiron 5570"), "Baterie");
  assert.equal(classifyCategory("SSD Samsung 970 EVO Plus 500GB NVMe"), "SSD / HDD");
  assert.equal(classifyCategory("Program de contabilitate pentru firme"), null); // "ram" must not fire inside "program"
  assert.equal(classifyCategory("Curea ceas piele"), null);
});

test("filterRelevantResults drops off-topic results", () => {
  const mk = (title: string) => ({
    shopId: "olx",
    shopName: "OLX",
    title,
    price: 100,
    url: `https://example.com/${encodeURIComponent(title)}`,
    image: null,
    category: null as string | null,
  });
  const kept = filterRelevantResults(
    [mk("Memorie Kingston 16GB DDR4"), mk("Folie protectie Xiaomi Redmi"), mk("Undita pescuit telescopica 4m")],
    "memorie DDR4 16GB"
  );
  assert.deepEqual(kept.map((r) => r.title), ["Memorie Kingston 16GB DDR4"]);
});
