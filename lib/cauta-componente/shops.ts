export type ShopResult = {
  shopId: string;
  shopName: string;
  title: string;
  price: number | null;
  url: string;
  image: string | null;
  category: string | null;
};

export type ShopStatus = {
  id: string;
  name: string;
  status: "ok" | "error";
  count: number;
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
  {
    id: "itdirect",
    name: "IT Direct",
    buildSearchUrl: (q) => `https://www.itdirect.ro/search/?q=${enc(q)}`,
  },
  {
    id: "accesorii-laptop",
    name: "Accesorii-Laptop.ro",
    buildSearchUrl: (q) => `https://accesorii-laptop.ro/cauta/?q=${enc(q)}`,
  },
  {
    id: "qwertykey",
    name: "QwertyKey",
    buildSearchUrl: (q) => `https://qwertykey.ro/search?q=${enc(q)}`,
  },
  {
    id: "okazii",
    name: "Okazii.ro",
    buildSearchUrl: (q) => `https://www.okazii.ro/cauta/${enc(q)}`,
  },
];
