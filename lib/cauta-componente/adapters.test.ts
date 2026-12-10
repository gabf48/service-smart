import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parsePriceRo,
  parseMediaGalaxy,
  parseHedonia,
  parseOlx,
} from "./adapters";
import type { ComponentShop } from "./shops";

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
        <img alt="Memorie desktop KINGSTON Fury Beast, 16GB DDR4" title="Memorie desktop KINGSTON Fury Beast, 16GB DDR4" />
      </a>
      <span class="lowest-installment-price">71,00 lei / luna</span>
      <div class="current-price"><span class="price-main">899</span><span class="price-decimal">,99 lei</span></div>
    </div>`;
  const results = parseMediaGalaxy(html, shop("mediagalaxy", "Media Galaxy"));
  assert.equal(results.length, 1);
  assert.equal(results[0].title, "Memorie desktop KINGSTON Fury Beast, 16GB DDR4");
  assert.equal(results[0].price, 899.99);
  assert.equal(results[0].url, "https://www.mediagalaxy.ro/ro/memorie-kingston-fury-16gb-ddr4-p12345.html");
});

test("parseHedonia extracts from .name a and .price", () => {
  const html = `
    <div class="product-layout">
      <div class="name"><a href="https://hedonia.ro/memorie-notebook-crucial-8gb-ddr4">Memorie notebook Crucial 8GB DDR4</a></div>
      <div class="price">229,00 lei <span>Fără TVA: 229,00 lei</span></div>
    </div>`;
  const results = parseHedonia(html, shop("hedonia", "Hedonia"));
  assert.equal(results.length, 1);
  assert.equal(results[0].price, 229);
  assert.match(results[0].url, /hedonia\.ro\/memorie-notebook-crucial-8gb-ddr4$/);
});

test("parseOlx extracts ad title, price and url", () => {
  const html = `
    <div data-testid="l-card" data-cy="l-card">
      <a href="/d/oferta/kit-ram-ddr4-16gb-IDl9Y3x.html">
        <h6>Kit RAM DDR4 16GB 3200MHz</h6>
        <span data-testid="ad-price">650 lei</span>
      </a>
    </div>`;
  const results = parseOlx(html, shop("olx", "OLX"));
  assert.equal(results.length, 1);
  assert.equal(results[0].price, 650);
  assert.match(results[0].url, /olx\.ro\/d\/oferta\/kit-ram-ddr4-16gb-IDl9Y3x\.html$/);
});
