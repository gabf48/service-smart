export type ShopResult = {
  shopId: string;
  shopName: string;
  title: string;
  price: number | null;
  url: string;
};

export type ShopStatus = {
  id: string;
  name: string;
  status: "ok" | "error";
  count: number;
};

export type ShortcutShop = {
  id: string;
  name: string;
  url: string;
};

export type ComponentShop = {
  id: string;
  name: string;
  buildSearchUrl: (query: string) => string;
};

const enc = encodeURIComponent;

/**
 * Shops with a working server-side search adapter (HTML with results).
 * Verified by probing the live search pages; extend by adding one entry
 * here plus a parser in adapters.ts.
 */
export const ADAPTER_SHOPS: ComponentShop[] = [
  {
    id: "mediagalaxy",
    name: "Media Galaxy",
    buildSearchUrl: (q) => `https://www.mediagalaxy.ro/cauta/${enc(q)}`,
  },
  {
    id: "hedonia",
    name: "Hedonia",
    buildSearchUrl: (q) =>
      `https://hedonia.ro/index.php?route=product/search&search=${enc(q)}`,
  },
  {
    id: "olx",
    name: "OLX",
    buildSearchUrl: (q) => `https://www.olx.ro/oferte/q-${enc(q)}/`,
  },
];

/**
 * Shops whose results are JS/API-only or behind bot protection from a
 * server IP. We do not scrape/bypass them; the UI links out to the
 * prefilled search instead.
 */
export const SHORTCUT_SHOPS: ComponentShop[] = [
  { id: "emag", name: "eMAG", buildSearchUrl: (q) => `https://www.emag.ro/search/${enc(q)}` },
  { id: "altex", name: "Altex", buildSearchUrl: (q) => `https://www.altex.ro/cauta/${enc(q)}` },
  { id: "evomag", name: "evoMAG", buildSearchUrl: (q) => `https://www.evomag.ro/?sn.q=${enc(q)}` },
  { id: "cel", name: "CEL.ro", buildSearchUrl: (q) => `https://www.cel.ro/cauta/${enc(q)}` },
  { id: "pcgarage", name: "PC Garage", buildSearchUrl: (q) => `https://www.pcgarage.ro/search/?q=${enc(q)}` },
  { id: "flanco", name: "Flanco", buildSearchUrl: (q) => `https://www.flanco.ro/cautari?query=${enc(q)}` },
  { id: "vexio", name: "Vexio", buildSearchUrl: (q) => `https://www.vexio.ro/cauta/${enc(q)}` },
  {
    id: "acumulator-shop",
    name: "Acumulator-Shop",
    buildSearchUrl: (q) => `https://www.acumulator-shop.ro/search?q=${enc(q)}`,
  },
  {
    id: "piese-laptop",
    name: "Piese-Laptop.ro",
    buildSearchUrl: (q) => `https://piese-laptop.ro/?c=${enc(q)}`,
  },
  {
    id: "powerlaptop",
    name: "PowerLaptop",
    buildSearchUrl: (q) =>
      `https://www.powerlaptop.ro/search.php?search_query=${enc(q)}`,
  },
];

export function buildShortcuts(query: string): ShortcutShop[] {
  return SHORTCUT_SHOPS.map((s) => ({ id: s.id, name: s.name, url: s.buildSearchUrl(query) }));
}
