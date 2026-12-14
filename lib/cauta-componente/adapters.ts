import * as cheerio from "cheerio";
import { ADAPTER_SHOPS, type ComponentShop, type ShopResult, type ShopStatus } from "./shops";
import { classifyCategory, filterRelevantResults, normalizeText } from "./relevance";

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
const FETCH_TIMEOUT_MS = 15_000;
const MAX_RESULTS_PER_SHOP = 24;

function logParserError(shopName: string, error: unknown, context?: string) {
  console.warn(`[cauta-componente] Parser error for ${shopName}${context ? ` (${context})` : ""}:`, error instanceof Error ? error.message : String(error));
}

/**
 * Parses a Romanian price string into a number (lei) or null.
 * Handles: "2.399,99 lei", "71,00 lei", "20.00 Lei", "229,00 lei Fără TVA: …",
 * "1 299 lei", "1299 lei", "Gratuit" → 0.
 */
export function parsePriceRo(text: string | null | undefined): number | null {
  if (!text) return null;
  const normalized = text.replace(/\s+,/g, ",").replace(/\s+/g, " ").trim(); // joins Spartacus split decimals: "2.399 ,99 lei"
  if (/^gratuit/i.test(normalized)) return 0;

  const m = normalized.match(/(\d{1,3}(?:[.\s]\d{3})+(?:[.,]\d{2})?|\d+(?:[.,]\d{2})?|\d+)\s*(?:lei|ron)?/i);
  // Prefer an explicit lei amount when present.
  const leiMatch = normalized.match(
    /(\d{1,3}(?:[.\s]\d{3})+(?:[.,]\d{2})?|\d+(?:[.,]\d{2})?)\s*(?:lei|ron)/i
  );
  const raw = (leiMatch ?? m)?.[1];
  if (!raw) return null;

  const compact = raw.replace(/\s/g, "");
  let value: number;
  if (/^\d{1,3}(\.\d{3})+$/.test(compact)) {
    value = Number(compact.replace(/\./g, "")); // thousand separators, no decimals
  } else if (compact.includes(",") && compact.includes(".")) {
    value = Number(compact.replace(/\./g, "").replace(",", "."));
  } else if (compact.includes(",")) {
    value = Number(compact.replace(",", "."));
  } else {
    value = Number(compact); // dot-decimal ("20.00") or integer
  }
  return Number.isFinite(value) ? value : null;
}

function firstLeiText($el: { text(): string }): string | null {
  const text = $el.text().replace(/\s+/g, " ").trim();
  const m = text.match(/\d[\d\s.,]*\s*(?:lei|ron)/i);
  return m ? m[0] : null;
}

function absolute(base: string, href: string | undefined | null): string | null {
  if (!href) return null;
  try {
    return new URL(href, base).toString();
  } catch {
    return null;
  }
}

function cleanTitle(t: string | undefined | null): string {
  return (t ?? "")
    .replace(/&nbsp;|&#0?160;/gi, " ") // some shops double-encode &nbsp; into titles
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

const UNAVAILABLE_PHRASES = ["stoc epuizat", "nu este in stoc", "out of stock", "comanda indisponibila"];
const UNAVAILABLE_TOKENS = new Set(["epuizat", "indisponibil", "indisponibila", "vandut"]);

/**
 * True when the card says the product is unavailable/out of stock.
 * Unavailable products are not shown at all.
 */
export function isUnavailable(cardText: string): boolean {
  const n = ` ${normalizeText(cardText)} `;
  if (UNAVAILABLE_PHRASES.some((p) => n.includes(` ${p} `) || n.includes(p))) return true;
  return n.split(" ").some((t) => UNAVAILABLE_TOKENS.has(t));
}

/**
 * Extracts a usable image URL from an <img> cheerio element: prefers srcset
 * when src is missing or a data: placeholder (common with lazy loading).
 */
function pickImage($img: { attr(name: string): string | undefined }): string | null {
  const src = $img.attr("src")?.trim();
  if (src && !src.startsWith("data:")) return src;
  const srcset = $img.attr("srcset")?.trim();
  if (srcset) {
    const first = srcset.split(",")[0]?.trim().split(/\s+/)[0];
    if (first && !first.startsWith("data:")) return first;
  }
  return src && !src.startsWith("data:") ? src : null;
}

function pushResult(
  out: ShopResult[],
  shop: ComponentShop,
  title: string,
  price: number | null,
  url: string | null,
  image: string | null = null
) {
  if (out.length >= MAX_RESULTS_PER_SHOP) return;
  const t = cleanTitle(title);
  if (!url || t.length < 8) return;
  if (out.some((r) => r.url === url)) return;
  out.push({
    shopId: shop.id,
    shopName: shop.name,
    title: t,
    price,
    url,
    image,
    category: classifyCategory(t),
  });
}

export function parseMediaGalaxy(html: string, shop: ComponentShop): ShopResult[] {
  const $ = cheerio.load(html);
  const out: ShopResult[] = [];

  // Try multiple card selectors for resilience
  const cardSelectors = [
    ".product-card",
    "[class*='product-card']",
    "article.product",
    "[data-product-id]",
    ".product-item",
  ];

  let cards = $();
  for (const sel of cardSelectors) {
    cards = $(sel);
    if (cards.length > 0) break;
  }

  if (cards.length === 0) {
    logParserError(shop.name, "No product cards found with any selector");
    return out;
  }

  cards.each((_, el) => {
    try {
      const card = $(el);
      if (
        card.find('[class*="out-of-stock"], [class*="unavailable"]').length > 0 ||
        isUnavailable(card.text())
      ) {
        return;
      }

      // More flexible link finding
      let link = card.find("a.product-card-link").first();
      if (!link.length) link = card.find("a[href*='/p/']").first();
      if (!link.length) link = card.find("a[href]").filter((_, a) => /\/p\/[A-Z0-9]+/.test($(a).attr("href") ?? "")).first();
      if (!link.length) link = card.find("a[href]").first();

      if (!link.length) return;

      // Multiple title sources
      const title =
        link.find("img").first().attr("alt") ||
        link.find("img").first().attr("title") ||
        card.find('[class*="product-name"], [class*="product-title"], [class*="name"]').first().text() ||
        link.text();

      // Multiple price sources
      const priceText =
        card.find(".current-price").first().text() ||
        card.find('[class*="price-main"]').first().text() + card.find('[class*="price-decimal"]').first().text() ||
        card
          .find('[class*="price"]')
          .filter((_, e) => !/installment/i.test($(e).attr("class") ?? "") && /lei|ron/i.test($(e).text()))
          .first()
          .text() ||
        firstLeiText(card);

      const image = absolute("https://www.mediagalaxy.ro/", pickImage(link.find("img").first()));
      pushResult(out, shop, title, parsePriceRo(priceText), absolute("https://www.mediagalaxy.ro/", link.attr("href")), image);
    } catch (e) {
      logParserError(shop.name, e, "card parsing");
    }
  });
  return out;
}

export function parseHedonia(html: string, shop: ComponentShop): ShopResult[] {
  const $ = cheerio.load(html);
  const out: ShopResult[] = [];
  $(".product-layout").each((_, el) => {
    const card = $(el);
    if (isUnavailable(card.text())) return;
    const link = card.find(".name a").first();
    // .price may contain "Fără TVA: …" suffix — parsePriceRo takes the first lei amount.
    const price = parsePriceRo(card.find(".price").first().text());
    const imgEl = card.find(".image img").first().length
      ? card.find(".image img").first()
      : card.find("img").first();
    const image = absolute("https://hedonia.ro/", pickImage(imgEl));
    pushResult(out, shop, link.text(), price, absolute("https://hedonia.ro/", link.attr("href")), image);
  });
  return out;
}

/**
 * OLX embeds the listing data — including the real photos of every ad — in a
 * `window.__PRERENDERED_STATE__` JSON blob. The rendered cards only show a
 * small thumbnail (or a `no_thumbnail.svg` placeholder when the thumbnail is
 * lazy-rendered), so the main photo is taken from this state instead.
 * Returns a map of ad path -> photo URL.
 */
function extractOlxStatePhotos(html: string): Map<string, string> {
  const photos = new Map<string, string>();
  const marker = "window.__PRERENDERED_STATE__=";
  const start = html.indexOf(marker);
  if (start === -1) return photos;

  // The value is a JSON-encoded string literal: find its boundaries.
  let i = start + marker.length;
  while (i < html.length && /\s/.test(html[i])) i++;
  if (html[i] !== '"') return photos;
  let j = i + 1;
  while (j < html.length) {
    if (html[j] === "\\") {
      j += 2;
      continue;
    }
    if (html[j] === '"') break;
    j++;
  }
  if (j >= html.length) return photos;

  try {
    const state = JSON.parse(JSON.parse(html.slice(i, j + 1)));
    const ads = state?.listing?.listing?.ads;
    if (!Array.isArray(ads)) return photos;
    for (const ad of ads) {
      const key = ad?.urlPath ?? (ad?.url ? String(ad.url).split("?")[0] : null);
      if (!key) continue;
      // photosSet holds pre-scaled variants ("<url> 1x,<url> 2x,<url> 3x");
      // the last one is the biggest and still small enough to load fast.
      const set = Array.isArray(ad?.photosSet) ? ad.photosSet[0] : null;
      let url: string | null = null;
      if (typeof set === "string" && set.length > 0) {
        const variants = set.split(",").map((v) => v.trim().replace(/\s+\d+x$/, ""));
        url = variants[variants.length - 1] ?? variants[0] ?? null;
      }
      if (!url && Array.isArray(ad?.photos) && ad.photos.length > 0) {
        url = String(ad.photos[0]);
      }
      if (!url) continue;
      photos.set(key, url.replace(":443/", "/"));
    }
  } catch {
    // A malformed state blob must not break the listing — fall back to the
    // thumbnail rendered in the card.
  }
  return photos;
}

export function parseOlx(html: string, shop: ComponentShop): ShopResult[] {
  const $ = cheerio.load(html);
  const out: ShopResult[] = [];
  const statePhotos = extractOlxStatePhotos(html);
  $('[data-testid="l-card"]').each((_, el) => {
    const card = $(el);
    if (isUnavailable(card.text())) return;
    const link = card.find('a[href*="/d/oferta/"]').first();
    const title =
      card.find("h6").first().text() ||
      card.find("img").first().attr("alt") ||
      link.text();
    const priceText =
      card.find('[data-testid="ad-price"]').first().text() || firstLeiText(card);
    const href = link.attr("href");
    const path = href ? href.split("?")[0] : null;
    const cardImage = pickImage(card.find("img").first());
    // The card thumbnail is either tiny or the "no photo" placeholder —
    // prefer the real photo from the listing state.
    const image =
      (path ? statePhotos.get(path) : null) ??
      (cardImage && !/no_thumbnail/i.test(cardImage)
        ? absolute("https://www.olx.ro/", cardImage)
        : null);
    pushResult(out, shop, title, parsePriceRo(priceText), absolute("https://www.olx.ro/", href), image);
  });
  return out;
}

/**
 * IT Direct (PrestaShop-like): cards are `article.product-box`; the title sits
 * in `h5.name a` (title attribute), the price in `.price strong` and the stock
 * state in `.availability` (e.g. "stoc suficient" / "la comanda").
 */
export function parseItDirect(html: string, shop: ComponentShop): ShopResult[] {
  const $ = cheerio.load(html);
  const out: ShopResult[] = [];

  // Try multiple card selectors
  const cardSelectors = [
    "article.product-box",
    "[class*='product-box']",
    ".product-item",
    "article.product",
    "[data-product-id]",
  ];

  let cards = $();
  for (const sel of cardSelectors) {
    cards = $(sel);
    if (cards.length > 0) break;
  }

  if (cards.length === 0) {
    logParserError(shop.name, "No product cards found with any selector");
    return out;
  }

  cards.each((_, el) => {
    try {
      const card = $(el);
      if (isUnavailable(card.text())) return;

      // More flexible link/title finding
      let link = card.find("h5.name a").first();
      if (!link.length) link = card.find(".product-name a, .product-title a, h3 a, h4 a, h5 a, .name a").first();
      if (!link.length) link = card.find("a[href]").first();

      if (!link.length) return;

      const title = link.attr("title") || link.text() || card.find("[class*='name'], [class*='title']").first().text();

      // Multiple price selectors
      const priceText =
        card.find(".price strong").first().text() ||
        card.find(".price").first().text() ||
        card.find("[class*='price']").filter((_, e) => /lei|ron/i.test($(e).text())).first().text() ||
        firstLeiText(card);

      const image = absolute("https://www.itdirect.ro/", pickImage(card.find("img").first()));
      pushResult(out, shop, title, parsePriceRo(priceText), absolute("https://www.itdirect.ro/", link.attr("href")), image);
    } catch (e) {
      logParserError(shop.name, e, "card parsing");
    }
  });
  return out;
}

/** Accesorii-Laptop.ro: simple `a.card` tiles with .card-t (title), .card-p (price). */
export function parseAccesoriiLaptop(html: string, shop: ComponentShop): ShopResult[] {
  const $ = cheerio.load(html);
  const out: ShopResult[] = [];

  // Try multiple card selectors
  const cardSelectors = [
    "a.card",
    "[class*='card']",
    ".product-card",
    "article.product",
    "[data-product]",
  ];

  let cards = $();
  for (const sel of cardSelectors) {
    cards = $(sel);
    if (cards.length > 0) break;
  }

  if (cards.length === 0) {
    logParserError(shop.name, "No product cards found with any selector");
    return out;
  }

  cards.each((_, el) => {
    try {
      const card = $(el);
      if (isUnavailable(card.text())) return;

      // Multiple title selectors
      const title =
        card.find(".card-t").first().text() ||
        card.find("[class*='title'], [class*='name'], h3, h4").first().text() ||
        card.attr("title") ||
        card.find("img").first().attr("alt") ||
        card.text().slice(0, 200);

      // Multiple price selectors
      const priceText =
        card.find(".card-p").first().text() ||
        card.find("[class*='price']").first().text() ||
        firstLeiText(card);

      // Handle both <a> card and wrapper card
      const href = card.is("a") ? card.attr("href") : card.find("a[href]").first().attr("href");
      const image = absolute("https://accesorii-laptop.ro/", pickImage(card.find("img").first()));

      if (!href) return;
      pushResult(out, shop, title, parsePriceRo(priceText), absolute("https://accesorii-laptop.ro/", href), image);
    } catch (e) {
      logParserError(shop.name, e, "card parsing");
    }
  });
  return out;
}

/**
 * QwertyKey (Shopify): the search page embeds the result list in
 * `a.predictive-search-result` tiles with `.reversed-link` (title) and
 * `.transcy-money` (price).
 */
export function parseQwertyKey(html: string, shop: ComponentShop): ShopResult[] {
  const $ = cheerio.load(html);
  const out: ShopResult[] = [];
  $("a.predictive-search-result").each((_, el) => {
    const card = $(el);
    if (isUnavailable(card.text())) return;
    const title = card.find(".reversed-link").first().text();
    const price = parsePriceRo(card.find(".transcy-money").first().text());
    let image = pickImage(card.find("img").first());
    if (image && image.startsWith("//")) image = `https:${image}`;
    pushResult(out, shop, title, price, absolute("https://qwertykey.ro/", card.attr("href")), image);
  });
  return out;
}

/**
 * Okazii.ro: classifieds site with product listings.
 * Search results are in .product-item or similar containers.
 * Title in .product-title a, price in .product-price, link in .product-title a.
 */
export function parseOkazii(html: string, shop: ComponentShop): ShopResult[] {
  const $ = cheerio.load(html);
  const out: ShopResult[] = [];

  // Try multiple card selectors for resilience
  const cardSelectors = [
    ".product-item",
    "[class*='product-item']",
    ".listing-item",
    "[class*='listing-item']",
    "article.ad",
    "[data-ad-id]",
    ".product-card",
  ];

  let cards = $();
  for (const sel of cardSelectors) {
    cards = $(sel);
    if (cards.length > 0) break;
  }

  if (cards.length === 0) {
    logParserError(shop.name, "No product cards found with any selector");
    return out;
  }

  cards.each((_, el) => {
    try {
      const card = $(el);
      if (isUnavailable(card.text())) return;

      // Multiple link/title finding strategies
      let link = card.find(".product-title a, .title a, h3 a, h2 a, .product-name a").first();
      if (!link.length) link = card.find("a[href*='/oferta/']").first();
      if (!link.length) link = card.find("a[href]").first();

      if (!link.length) return;

      // Multiple title sources
      const title =
        link.attr("title") ||
        link.find("img").first().attr("alt") ||
        link.text() ||
        card.find('[class*="title"], [class*="name"]').first().text();

      // Multiple price sources
      const priceText =
        card.find(".product-price, .price, [class*='price']").first().text() ||
        firstLeiText(card);

      const image = absolute("https://www.okazii.ro/", pickImage(card.find("img").first()));
      pushResult(out, shop, title, parsePriceRo(priceText), absolute("https://www.okazii.ro/", link.attr("href")), image);
    } catch (e) {
      logParserError(shop.name, e, "card parsing");
    }
  });
  return out;
}

const PARSERS: Record<string, (html: string, shop: ComponentShop) => ShopResult[]> = {
  mediagalaxy: parseMediaGalaxy,
  hedonia: parseHedonia,
  olx: parseOlx,
  itdirect: parseItDirect,
  "accesorii-laptop": parseAccesoriiLaptop,
  qwertykey: parseQwertyKey,
  okazii: parseOkazii,
};

async function fetchHtml(url: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        "Accept-Language": "ro-RO,ro;q=0.9",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
      signal: controller.signal,
    });
    const body = await res.text();
    // Check for Cloudflare challenge page regardless of HTTP status
    // (CF can return 403, 503, or 200 with the challenge page)
    if (/Just a moment|Attention Required|cf-browser-verification/i.test(body.slice(0, 8000))) {
      throw new Error("Bot protection (Cloudflare)");
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return body;
  } catch (e) {
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export type ComponentSearchResponse = {
  query: string;
  results: ShopResult[];
  shops: ShopStatus[];
};

/**
 * Runs all shop adapters in parallel for a query. A failing shop is
 * reported in `shops` with status "error" and never breaks the whole search.
 * Shops whose search requires ALL terms (e.g. Accesorii-Laptop.ro) get one
 * retry with the shortened query when the exact one returns nothing; the
 * relevance filter still judges results against the full query.
 */
export async function searchAllShops(query: string): Promise<ComponentSearchResponse> {
  const fallbackQuery = query.trim().split(/\s+/).slice(0, -1).join(" ");
  const settled = await Promise.allSettled(
    ADAPTER_SHOPS.map(async (shop) => {
      const parser = PARSERS[shop.id];
      if (!parser) throw new Error(`No parser for shop ${shop.id}`);
      try {
        const html = await fetchHtml(shop.buildSearchUrl(query));
        let results = parser(html, shop);
        if (results.length === 0 && fallbackQuery.length >= 2 && fallbackQuery !== query.trim()) {
          const retryHtml = await fetchHtml(shop.buildSearchUrl(fallbackQuery));
          results = parser(retryHtml, shop);
        }
        return { shop, results };
      } catch (e) {
        logParserError(shop.name, e, "fetch/parse");
        throw e;
      }
    })
  );

  const results: ShopResult[] = [];
  const shops: ShopStatus[] = settled.map((s, i) => {
    const shop = ADAPTER_SHOPS[i];
    if (s.status === "fulfilled") {
      const relevant = filterRelevantResults(s.value.results, query);
      results.push(...relevant);
      return { id: shop.id, name: shop.name, status: "ok" as const, count: relevant.length };
    }
    // Log the actual error for debugging
    if (s.status === "rejected") {
      console.error(`[cauta-componente] Shop ${shop.name} (${shop.id}) failed:`, s.reason);
    }
    return { id: shop.id, name: shop.name, status: "error" as const, count: 0 };
  });

  return { query, results, shops };
}
