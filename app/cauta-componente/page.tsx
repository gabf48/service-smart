"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import ProtectedRoute from "@/components/ProtectedRoute";
import type { ReactNode } from "react";
import type { ShopResult, ShopStatus } from "@/lib/cauta-componente/shops";

type SearchResponse = {
  query: string;
  results: ShopResult[];
  shops: ShopStatus[];
};

type SortMode = "relevance" | "price-asc" | "price-desc";

const priceFormatter = new Intl.NumberFormat("ro-RO", {
  style: "currency",
  currency: "RON",
  maximumFractionDigits: 2,
});

function formatPrice(price: number | null): string {
  if (price === null) return "—";
  if (price === 0) return "Gratuit";
  return priceFormatter.format(price);
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Wraps query terms (3+ chars) found in the title with <mark>, keeping original casing. */
function highlightTitle(title: string, query: string): ReactNode {
  const terms = [...new Set(query.toLowerCase().split(/\s+/).filter((t) => t.length >= 3))];
  if (terms.length === 0) return title;
  const pattern = new RegExp(`(${terms.map(escapeRegExp).join("|")})`, "ig");
  const parts = title.split(pattern);
  return parts.map((part, i) =>
    terms.includes(part.toLowerCase()) ? (
      <mark key={i} className="rounded bg-yellow-400/40 px-0.5 text-yellow-100">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

function CautaComponenteInner() {
  const searchParams = useSearchParams();
  const [input, setInput] = useState(searchParams.get("q") ?? "");
  const [submittedQuery, setSubmittedQuery] = useState(searchParams.get("q") ?? "");
  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<SortMode>("price-asc");
  const [shopFilter, setShopFilter] = useState<string>("all");
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");

  useEffect(() => {
    if (!submittedQuery.trim()) return;
    let cancelled = false;
    fetch(`/api/cauta-componente?q=${encodeURIComponent(submittedQuery.trim())}`)
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error || "Căutarea a eșuat.");
        if (!cancelled) setData(json as SearchResponse);
      })
      .catch((e) => {
        if (!cancelled) setError(e?.message || "Căutarea a eșuat.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [submittedQuery]);

  const visibleResults = useMemo(() => {
    if (!data) return [];
    const min = parseFloat(priceMin.replace(",", "."));
    const max = parseFloat(priceMax.replace(",", "."));
    const hasMin = Number.isFinite(min);
    const hasMax = Number.isFinite(max);
    const rows = data.results.filter((r) => {
      if (shopFilter !== "all" && r.shopId !== shopFilter) return false;
      // When a price range is set, results without a price are excluded.
      if ((hasMin || hasMax) && r.price === null) return false;
      if (hasMin && (r.price ?? -Infinity) < min) return false;
      if (hasMax && (r.price ?? Infinity) > max) return false;
      return true;
    });
    if (sort === "price-asc") {
      rows.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    } else if (sort === "price-desc") {
      rows.sort((a, b) => (b.price ?? -Infinity) - (a.price ?? -Infinity));
    }
    return rows;
  }, [data, sort, shopFilter, priceMin, priceMax]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold text-white">Caută componente</h1>
      <p className="mt-1 text-sm text-zinc-400">
        Caută piese de laptop în magazinele din România. Rezultatele sunt agregate automat —
        verifică stocul și prețul pe pagina magazinului.
      </p>

      <form
        className="mt-6 flex flex-col gap-3 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          setShopFilter("all");
          setPriceMin("");
          setPriceMax("");
          setError(null);
          setLoading(true);
          setSubmittedQuery(input);
        }}
      >
        <input
          data-testid="cauta-componente-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ex.: memorie DDR4 16GB, SSD 512GB, baterie HP 807956…"
          className="flex-1 rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-white placeholder:text-zinc-500 focus:border-blue-500 focus:outline-none"
        />
        <button
          data-testid="cauta-componente-submit"
          type="submit"
          disabled={loading || input.trim().length < 2}
          className="rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Se caută…" : "Caută"}
        </button>
      </form>

      {error && (
        <p className="mt-6 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-red-300">{error}</p>
      )}

      {loading && (
        <div
          data-testid="cauta-componente-loading"
          className="mt-10 flex flex-col items-center gap-3 text-zinc-400"
          role="status"
          aria-live="polite"
        >
          <span className="h-10 w-10 animate-spin rounded-full border-4 border-white/10 border-t-blue-500" />
          <span className="text-sm">Se caută componente în magazine…</span>
        </div>
      )}

      {data && (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            {data.shops.map((s) => (
              <button
                key={s.id}
                type="button"
                data-testid={`cauta-componente-shop-${s.id}`}
                onClick={() => setShopFilter(shopFilter === s.id ? "all" : s.id)}
                className={`rounded-full border px-3 py-1 text-sm ${
                  shopFilter === s.id
                    ? "border-blue-500 bg-blue-600 text-white"
                    : "border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
                }`}
              >
                {s.name}: {s.status === "ok" ? s.count : "indisponibil"}
              </button>
            ))}
            <span className="flex items-center gap-1.5 text-sm text-zinc-400">
              Preț:
              <input
                data-testid="cauta-componente-price-min"
                type="number"
                min="0"
                inputMode="decimal"
                placeholder="min"
                value={priceMin}
                onChange={(e) => setPriceMin(e.target.value)}
                className="w-24 rounded-lg border border-white/10 bg-zinc-900 px-2 py-1.5 text-white placeholder:text-zinc-600 focus:border-blue-500 focus:outline-none"
              />
              –
              <input
                data-testid="cauta-componente-price-max"
                type="number"
                min="0"
                inputMode="decimal"
                placeholder="max"
                value={priceMax}
                onChange={(e) => setPriceMax(e.target.value)}
                className="w-24 rounded-lg border border-white/10 bg-zinc-900 px-2 py-1.5 text-white placeholder:text-zinc-600 focus:border-blue-500 focus:outline-none"
              />
              lei
            </span>
            <span className="ml-auto flex items-center gap-2 text-sm text-zinc-400">
              Sortează:
              <select
                data-testid="cauta-componente-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortMode)}
                className="rounded-lg border border-white/10 bg-zinc-900 px-2 py-1.5 text-white"
              >
                <option value="relevance">Relevanță</option>
                <option value="price-asc">Preț crescător</option>
                <option value="price-desc">Preț descrescător</option>
              </select>
            </span>
          </div>

          {visibleResults.length === 0 ? (
            <p className="mt-8 text-zinc-400">
              Niciun rezultat{shopFilter !== "all" ? " în acest magazin" : ""} pentru „{data.query}”.
            </p>
          ) : (
            <ul data-testid="cauta-componente-results" className="mt-4 divide-y divide-white/5 rounded-xl border border-white/10 bg-white/[0.03]">
              {visibleResults.map((r) => (
                <li
                  key={`${r.shopId}-${r.url}`}
                  data-testid="cauta-componente-row"
                  data-shop={r.shopId}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-white/5"
                >
                  {r.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={r.image}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-14 w-14 shrink-0 rounded-lg border border-white/10 bg-white/5 object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  )}
                  <span className="min-w-0 flex-1">
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block truncate text-sm text-zinc-100 hover:text-blue-300 hover:underline"
                      title={r.title}
                    >
                      {highlightTitle(r.title, data.query)}
                    </a>
                    <span className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500">
                      <span>{r.shopName}</span>
                      {r.category && (
                        <span
                          data-testid="cauta-componente-category"
                          className="rounded-full border border-blue-500/30 bg-blue-500/10 px-2 py-0.5 text-[11px] font-medium text-blue-300"
                        >
                          {r.category}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-white">{formatPrice(r.price)}</span>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-3 text-xs text-zinc-500">
            {visibleResults.length} rezultate afișate · magazinele marcate „indisponibil” nu au răspuns
            la căutare în acest moment.
          </p>
        </>
      )}

    </main>
  );
}

export default function CautaComponentePage() {
  return (
    <ProtectedRoute role="admin" adminMenuKey="cauta-componente">
      <Suspense fallback={null}>
        <CautaComponenteInner />
      </Suspense>
    </ProtectedRoute>
  );
}
