import { test } from "node:test";
import assert from "node:assert/strict";

/**
 * searchAllShops tests with a stubbed global fetch — no network access.
 * The stub returns a small HTML fixture per shop and records the URLs it
 * was called with, so retries and error handling can be asserted.
 */
type Call = { url: string; count: number };

const FIXTURES: Record<string, string> = {
  "www.mediagalaxy.ro": `
    <div class="product-card">
      <a class="product-card-link" href="/ro/memorie-kingston-16gb-ddr4-p1.html">
        <img src="/img/kingston.jpg" alt="Memorie KINGSTON Fury Beast 16GB DDR4" />
      </a>
      <div class="current-price">899,99 lei</div>
    </div>`,
  "hedonia.ro": `
    <div class="product-layout">
      <div class="name"><a href="/memorie-crucial-8gb-ddr4">Memorie notebook Crucial 8GB DDR4</a></div>
      <div class="price">229,00 lei</div>
    </div>`,
  "www.olx.ro": `
    <div data-testid="l-card">
      <a href="/d/oferta/kit-ram-ddr4-16gb-ID1.html">
        <img src="https://cdn.olx.ro/ram.jpg" alt="Kit RAM DDR4 16GB" />
        <h6>Kit RAM DDR4 16GB 3200MHz</h6>
        <span data-testid="ad-price">650 lei</span>
      </a>
    </div>`,
  "www.itdirect.ro": `
    <article class="product-box item grid-group-item">
      <h5 class="name"><a href="/placi-de-baza/gigabyte/h610i/" title="Placa de baza GIGABYTE H610I DDR4">Placa de baza GIGABYTE H610I DDR4</a></h5>
      <div class="price"><strong>658,05 lei</strong></div>
    </article>`,
  "accesorii-laptop.ro": `
    <a class="card" href="/p/baterie-laptop/">
      <span class="card-t">Green Cell baterie de laptop</span>
      <span class="card-p"><strong>191,99 lei</strong></span>
    </a>`,
  "qwertykey.ro": `
    <a class="predictive-search-result" href="/products/qwertykey-h61-pro">
      <span class="reversed-link">QwertyKey H61 Pro Tastatura Mecanica</span>
      <span class="transcy-money">199,00 LEI</span>
    </a>`,
  "www.okazii.ro": `
    <div class="product-item">
      <div class="product-title"><a href="/oferta/memorie-ram-ddr4-16gb-ID1.html" title="Memorie RAM DDR4 16GB 3200MHz">Memorie RAM DDR4 16GB 3200MHz</a></div>
      <div class="product-price">550,00 lei</div>
      <img src="/img/ram-okazii.jpg" alt="Memorie RAM" />
    </div>`,
};

const realFetch = globalThis.fetch;

function stubFetch(handler: (url: string) => { status?: number; body?: string } | null) {
  const calls: Call[] = [];
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    calls.push({ url, count: calls.length + 1 });
    const res = handler(url);
    if (!res) throw new Error(`network error for ${url}`);
    const status = res.status ?? 200;
    return new Response(res.body ?? "", { status });
  }) as typeof fetch;
  return calls;
}

function restoreFetch() {
  globalThis.fetch = realFetch;
}

async function run() {
  // ---- all shops answer
  {
    const { searchAllShops } = await import("./adapters");
    stubFetch((url) => {
      const host = new URL(url).hostname;
      const fixture = FIXTURES[host];
      return fixture ? { body: fixture } : null;
    });
    try {
      const res = await searchAllShops("memorie DDR4");
      assert.equal(res.query, "memorie DDR4");
      assert.equal(res.shops.length, 7);
      assert.ok(res.shops.every((s) => s.status === "ok"), "toate magazinele ar trebui sa raspunda");
      // Media Galaxy, Hedonia and OLX match the query; the others do not and
      // must be filtered out by relevance.
      const byShop = Object.fromEntries(res.shops.map((s) => [s.id, s.count]));
      assert.equal(byShop.mediagalaxy, 1);
      assert.equal(byShop.hedonia, 1);
      assert.equal(byShop.olx, 1);
      assert.equal(byShop.okazii, 1);
      assert.equal(byShop.itdirect, 0);
      assert.equal(byShop["accesorii-laptop"], 0);
      assert.equal(byShop.qwertykey, 0);
      assert.ok(res.results.every((r) => r.image !== undefined && r.category !== undefined));
    } finally {
      restoreFetch();
    }
  }

  // ---- a failing shop is reported as error and does not break the search
  {
    const { searchAllShops } = await import("./adapters");
    stubFetch((url) => {
      const host = new URL(url).hostname;
      if (host === "www.olx.ro") return { status: 500 };
      const fixture = FIXTURES[host];
      return fixture ? { body: fixture } : null;
    });
    try {
      const res = await searchAllShops("memorie DDR4");
      const olx = res.shops.find((s) => s.id === "olx");
      assert.equal(olx?.status, "error");
      assert.equal(olx?.count, 0);
      assert.ok(res.results.length > 0, "rezultatele celorlalte magazine raman");
    } finally {
      restoreFetch();
    }
  }

  // ---- a shop requiring all terms is retried with the shortened query
  {
    const { searchAllShops } = await import("./adapters");
    const calls = stubFetch((url) => {
      const host = new URL(url).hostname;
      if (host === "accesorii-laptop.ro") {
        // Only the two-word query ("baterie laptop") returns a result.
        const decoded = decodeURIComponent(url);
        return decoded.includes("q=baterie laptop") && !decoded.includes("HP")
          ? { body: FIXTURES["accesorii-laptop.ro"] }
          : { body: "" };
      }
      const fixture = FIXTURES[host];
      return fixture ? { body: fixture } : null;
    });
    try {
      const res = await searchAllShops("baterie laptop HP");
      const acc = res.shops.find((s) => s.id === "accesorii-laptop");
      assert.equal(acc?.count, 1, "retry cu query scurtat");
      const retried = calls.some(
        (c) => c.url.includes("accesorii-laptop.ro") && decodeURIComponent(c.url).includes("q=baterie laptop") && !decodeURIComponent(c.url).includes("HP"),
      );
      assert.ok(retried, "magazinul a fost interogat din nou cu query scurtat");
    } finally {
      restoreFetch();
    }
  }

  // ---- network failure for one shop does not break the whole search
  {
    const { searchAllShops } = await import("./adapters");
    stubFetch((url) => {
      const host = new URL(url).hostname;
      if (host === "qwertykey.ro") return null; // throws
      const fixture = FIXTURES[host];
      return fixture ? { body: fixture } : null;
    });
    try {
      const res = await searchAllShops("memorie DDR4");
      const qw = res.shops.find((s) => s.id === "qwertykey");
      assert.equal(qw?.status, "error");
      assert.ok(res.shops.filter((s) => s.status === "ok").length >= 3);
    } finally {
      restoreFetch();
    }
  }

  // ---- Cloudflare challenge pages are treated as errors, never parsed
  {
    const { searchAllShops } = await import("./adapters");
    stubFetch((url) => {
      const host = new URL(url).hostname;
      if (host === "hedonia.ro") {
        return { body: "<html><head><title>Just a moment...</title></head><body>Attention Required</body></html>" };
      }
      const fixture = FIXTURES[host];
      return fixture ? { body: fixture } : null;
    });
    try {
      const res = await searchAllShops("memorie DDR4");
      const hed = res.shops.find((s) => s.id === "hedonia");
      assert.equal(hed?.status, "error");
      assert.equal(res.results.filter((r) => r.shopId === "hedonia").length, 0);
    } finally {
      restoreFetch();
    }
  }
}

test("searchAllShops aggregates shops, filters relevance and survives failures", async () => {
  await run();
});
