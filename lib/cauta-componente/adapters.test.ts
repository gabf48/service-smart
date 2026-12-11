import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parsePriceRo,
  parseMediaGalaxy,
  parseHedonia,
  parseOlx,
  parseItDirect,
  parseAccesoriiLaptop,
  parseQwertyKey,
  isUnavailable,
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

test("parseOlx takes the main photo from the listing state", () => {
  // OLX renders a placeholder/small thumbnail in the card, but the real photo
  // (in its biggest pre-scaled variant) is in the prerendered state.
  const state = JSON.stringify({
    listing: {
      listing: {
        ads: [
          {
            urlPath: "/d/oferta/kit-ram-ddr4-16gb-IDl9Y3x.html",
            photosSet: [
              "https://frankfurt.apollo.olxcdn.com:443/v1/files/abc-RO/image;s=389x272 1x,https://frankfurt.apollo.olxcdn.com:443/v1/files/abc-RO/image;s=1000x700 3x",
            ],
            photos: ["https://frankfurt.apollo.olxcdn.com:443/v1/files/abc-RO/image;s=1824x1368"],
          },
        ],
      },
    },
  });
  const html = `
    <script>window.__PRERENDERED_STATE__= ${JSON.stringify(state)};</script>
    <div data-testid="l-card">
      <a href="/d/oferta/kit-ram-ddr4-16gb-IDl9Y3x.html?search_reason=search">
        <img src="https://www.olx.ro/app/static/media/no_thumbnail.15f456ec5.svg" alt="Kit RAM DDR4 16GB" />
        <h6>Kit RAM DDR4 16GB 3200MHz</h6>
        <span data-testid="ad-price">650 lei</span>
      </a>
    </div>`;
  const results = parseOlx(html, shop("olx", "OLX"));
  assert.equal(results.length, 1);
  // The 1000x700 variant from photosSet, without the redundant :443 port.
  assert.equal(results[0].image, "https://frankfurt.apollo.olxcdn.com/v1/files/abc-RO/image;s=1000x700");
});

test("parseOlx never shows the no-photo placeholder", () => {
  const html = `
    <div data-testid="l-card">
      <a href="/d/oferta/fara-poza-IDl9Y3x.html">
        <img src="https://www.olx.ro/app/static/media/no_thumbnail.15f456ec5.svg" alt="Produs fara poza" />
        <h6>Produs fara poza memorie</h6>
        <span data-testid="ad-price">100 lei</span>
      </a>
    </div>`;
  const results = parseOlx(html, shop("olx", "OLX"));
  assert.equal(results.length, 1);
  assert.equal(results[0].image, null);
});

test("classifyCategory guesses component categories from titles", () => {
  assert.equal(classifyCategory("Memorie Kingston 16GB DDR4"), "Memorie RAM");
  assert.equal(classifyCategory("Tastatura laptop HP Pavilion 15"), "Tastatură");
  assert.equal(classifyCategory("Display LAPTOP Lenovo IdeaPad 3 15.6 FHD"), "Display");
  assert.equal(classifyCategory("Baterie laptop Dell Inspiron 5570"), "Baterie");
  assert.equal(classifyCategory("SSD Samsung 970 EVO Plus 500GB NVMe"), "SSD / HDD");
  assert.equal(classifyCategory("Program de contabilitate pentru firme"), null); // "ram" must not fire inside "program"
  assert.equal(classifyCategory("Curea ceas piele"), null);
  // Whole laptops are never mislabeled as the SSD/RAM inside them.
  assert.equal(classifyCategory("Laptop Lenovo IdeaPad Slim 3 SSD 512GB 16GB RAM"), "Laptop");
  assert.equal(classifyCategory("Memorie laptop Kingston 16GB DDR4"), "Memorie RAM");
  assert.equal(classifyCategory("Placa video NVIDIA GeForce RTX 4060"), "Placă video");
  assert.equal(classifyCategory("Cooler procesor Arctic Freezer 36"), "Cooler / Ventilator");
  assert.equal(classifyCategory("Webcam Logitech C920 HD Pro"), "Webcam");
  assert.equal(classifyCategory("Incarcator laptop HP 65W USB-C"), "Încărcător");
  assert.equal(classifyCategory("Touchpad laptop Lenovo IdeaPad"), "Touchpad");
  assert.equal(classifyCategory("Procesor Intel Core i5-11350H"), "Procesor");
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

  // Random strings must not return unfiltered listings.
  assert.deepEqual(
    filterRelevantResults([mk("Memorie Kingston 16GB DDR4")], "xyzqqw").map((r) => r.title),
    []
  );
  assert.deepEqual(
    filterRelevantResults([mk("Memorie Kingston 16GB DDR4")], "abc def").map((r) => r.title),
    []
  );

  // Car bulbs are never shown, whatever the query.
  assert.deepEqual(
    filterRelevantResults([mk("Becuri auto xenon H7 6000K")], "xenon").map((r) => r.title),
    []
  );

  // Whole laptops are dropped for component searches, kept for laptop searches.
  assert.deepEqual(
    filterRelevantResults([mk("Laptop Lenovo SSD 512GB memorie 16GB")], "SSD 512GB memorie").map((r) => r.title),
    []
  );
  assert.deepEqual(
    filterRelevantResults([mk("Laptop Lenovo SSD 512GB memorie 16GB")], "laptop Lenovo SSD").map((r) => r.title),
    ["Laptop Lenovo SSD 512GB memorie 16GB"]
  );

  // Refurbished laptops named by brand line are laptops too.
  assert.deepEqual(
    filterRelevantResults([mk("Lenovo ThinkPad E15 Gen 2, AMD Ryzen 5 4500U, 16GB DDR4, 512GB SSD")], "SSD 512GB").map((r) => r.title),
    []
  );
  // ...but a part FOR such a laptop (no CPU/screen signals) is kept.
  assert.deepEqual(
    filterRelevantResults([mk("HDD 500GB laptop ThinkPad T480 SATA")], "hdd 500gb").map((r) => r.title),
    ["HDD 500GB laptop ThinkPad T480 SATA"]
  );

  assert.deepEqual(
    filterRelevantResults([mk("Lenovo ThinkBook 15 G2, Intel Core i5-1135G7, 16GB DDR4, 512GB SSD")], "SSD 512GB").map((r) => r.title),
    []
  );
  assert.deepEqual(
    filterRelevantResults([mk("Procesor Intel Core i5-11350H")], "procesor intel core i5").map((r) => r.title),
    ["Procesor Intel Core i5-11350H"]
  );

  // Category shortcut no longer bypasses the two-term rule.
  assert.deepEqual(
    filterRelevantResults([mk("Memorie Kingston 32GB DDR5")], "memorie DDR4 16GB").map((r) => r.title),
    []
  );

  // Stopword-only / very short queries still require a real term match.
  assert.deepEqual(
    filterRelevantResults([mk("Baterie laptop Dell Inspiron"), mk("Memorie Kingston 16GB")], "laptop").map((r) => r.title),
    ["Baterie laptop Dell Inspiron"]
  );
  assert.deepEqual(
    filterRelevantResults([mk("Baterie HP 807956-001"), mk("Baterie Dell 35Wh")], "hp").map((r) => r.title),
    ["Baterie HP 807956-001"]
  );
});

test("unavailable products are detected and excluded", () => {
  assert.equal(isUnavailable("Stoc epuizat"), true);
  assert.equal(isUnavailable("Produs indisponibil acum"), true);
  assert.equal(isUnavailable("Adaugă în coș 899,99 lei"), false);

  const mgHtml = `
    <div class="product-card">
      <a class="product-card-link" href="/ro/memorie-p12345.html">
        <img src="https://media-cdn.mediagalaxy.ro/x.jpg" alt="Memorie Kingston 16GB DDR4" />
      </a>
      <span>Stoc epuizat</span>
      <div class="current-price">899,99 lei</div>
    </div>`;
  assert.deepEqual(parseMediaGalaxy(mgHtml, shop("mediagalaxy", "Media Galaxy")), []);

  const hedoniaHtml = `
    <div class="product-layout">
      <div class="name"><a href="https://hedonia.ro/memorie-crucial-8gb">Memorie notebook Crucial 8GB DDR4</a></div>
      <div class="price">229,00 lei</div>
      <div>Stoc: epuizat</div>
    </div>`;
  assert.deepEqual(parseHedonia(hedoniaHtml, shop("hedonia", "Hedonia")), []);
});

test("parseItDirect extracts title, price, image and url", () => {
  const html = `
    <article class="product-box item col-xs-6 grid-group-item">
      <div class="grid-full image text-center">
        <a href="https://www.itdirect.ro/placi-de-baza/gigabyte/h610i/" title="Placa de baza GIGABYTE H610I DDR4">
          <img class="img-responsive" src="/images/products/img1/20648/thumbnails/h610i.png" alt="Placa de baza GIGABYTE H610I DDR4" />
        </a>
      </div>
      <h5 class="name"><a href="https://www.itdirect.ro/placi-de-baza/gigabyte/h610i/" title="Placa de baza GIGABYTE H610I DDR4">Placa de baza GIGABYTE H610I DDR4</a></h5>
      <div class="availability instock">stoc suficient</div>
      <div class="price margin-bottom-xs clearfix"><div class="pull-left"><strong>658,05 lei</strong></div></div>
    </article>`;
  const results = parseItDirect(html, shop("itdirect", "IT Direct"));
  assert.equal(results.length, 1);
  assert.equal(results[0].title, "Placa de baza GIGABYTE H610I DDR4");
  assert.equal(results[0].price, 658.05);
  assert.equal(results[0].image, "https://www.itdirect.ro/images/products/img1/20648/thumbnails/h610i.png");
  assert.equal(results[0].url, "https://www.itdirect.ro/placi-de-baza/gigabyte/h610i/");
  assert.equal(results[0].category, "Placă de bază");
});

test("parseAccesoriiLaptop extracts card title, price and image", () => {
  const html = `
    <a class="card" href="/p/green-cell-baterie-laptop/" >
      <span class="card-img"><img src="/i/baterie.webp" alt="Green Cell baterie de laptop" /></span>
      <span class="card-t">Green Cell baterie de laptop, compatibil cu Acer</span>
      <span class="card-p"><strong>191,99 lei</strong></span>
    </a>`;
  const results = parseAccesoriiLaptop(html, shop("accesorii-laptop", "Accesorii-Laptop.ro"));
  assert.equal(results.length, 1);
  assert.equal(results[0].price, 191.99);
  assert.equal(results[0].image, "https://accesorii-laptop.ro/i/baterie.webp");
  assert.equal(results[0].url, "https://accesorii-laptop.ro/p/green-cell-baterie-laptop/");
  assert.equal(results[0].category, "Baterie");
});

test("parseQwertyKey extracts predictive search results", () => {
  const html = `
    <a class="predictive-search-result group" href="/products/qwertykey-h61-pro">
      <span class="reversed-link">QwertyKey H61 Pro V2 – Tastatura Mecanica Gaming</span>
      <price-list class="price-list">
        <sale-price><span class="transcy-money">199,00 LEI</span></sale-price>
      </price-list>
      <img src="//qwertykey.ro/cdn/shop/files/h61.webp?v=1" />
    </a>`;
  const results = parseQwertyKey(html, shop("qwertykey", "QwertyKey"));
  assert.equal(results.length, 1);
  assert.equal(results[0].price, 199);
  assert.equal(results[0].image, "https://qwertykey.ro/cdn/shop/files/h61.webp?v=1");
  assert.equal(results[0].url, "https://qwertykey.ro/products/qwertykey-h61-pro");
  assert.equal(results[0].category, "Tastatură");
});
