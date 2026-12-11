/**
 * Site diagnostics for GitHub Actions (manual/scheduled runs).
 *
 * Checks, per environment (production and/or staging):
 *  - HTTP reachability of the key public routes
 *  - the deployed build version (APP_VERSION badge)
 *  - exactly one H1 per public page, with no duplicate heading texts
 *  - reachability of the images referenced by those pages
 *  - health of the "Caută componente" shop adapters (6 Romanian shops):
 *    performs real searches and reports per-shop status + result counts
 *
 * The DOM is read with a real browser (Playwright) because several pages
 * render client-side (e.g. /reviews), so the server HTML alone is not
 * representative of what a visitor sees.
 *
 * Writes a Markdown report to $GITHUB_STEP_SUMMARY and exits non-zero ONLY
 * when the site is unreachable or a page has no/duplicate H1. Shop outages
 * are reported as warnings and never fail the job.
 *
 * Usage:
 *   npx tsx scripts/diagnostics.ts [--env=production|staging|both]
 * Env vars:
 *   DIAG_PRODUCTION_URL  (default https://service-smart.ro)
 *   DIAG_STAGING_URL     (default https://stg.service-smart.ro)
 */
import { chromium, type Browser } from "playwright-core";
import { searchAllShops } from "../lib/cauta-componente/adapters";
import { ADAPTER_SHOPS } from "../lib/cauta-componente/shops";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

type EnvName = "production" | "staging";

const ENV_URLS: Record<EnvName, string> = {
  production: process.env.DIAG_PRODUCTION_URL || "https://service-smart.ro",
  staging: process.env.DIAG_STAGING_URL || "https://stg.service-smart.ro",
};

const ROUTES = [
  "/home",
  "/servicii",
  "/contact",
  "/reviews",
  "/pricing",
  "/posts",
  "/termeni-si-conditii",
];

type EnvReport = {
  env: EnvName;
  base: string;
  version: string;
  routes: Array<{
    route: string;
    status: number;
    h1Count: number;
    h1: string;
    dupes: string[];
    images: number;
    brokenImages: number;
  }>;
  shops: Array<{ name: string; status: "ok" | "error"; count: number }>;
  unreachable: boolean;
};

async function imageOk(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Range: "bytes=0-2047" },
      signal: AbortSignal.timeout(10_000),
      redirect: "follow",
    });
    return res.ok && Number(res.headers.get("content-length") ?? "1") > 0;
  } catch {
    return false;
  }
}

async function checkEnv(browser: Browser, env: EnvName): Promise<EnvReport> {
  const base = ENV_URLS[env].replace(/\/$/, "");
  const report: EnvReport = {
    env,
    base,
    version: "necunoscută",
    routes: [],
    shops: [],
    unreachable: false,
  };

  const context = await browser.newContext({ userAgent: UA, locale: "ro-RO" });
  const page = await context.newPage();

  try {
    const res = await page.goto(`${base}/home`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!res || res.status() >= 400) {
      throw new Error(`HTTP ${res?.status() ?? 0}`);
    }
    // The badge text is split by React into "APP_VERSION:" + value, so read
    // the version from the title attribute instead.
    const version = await page
      .locator('[data-testid="app-version"]')
      .first()
      .getAttribute("title")
      .catch(() => null);
    if (version) report.version = version.replace(/^Version\s+/i, "").trim();
  } catch (e) {
    report.unreachable = true;
    console.error(`[${env}] unreachable:`, e instanceof Error ? e.message : e);
    await context.close();
    return report;
  }

  for (const route of ROUTES) {
    let status = 0;
    let h1Count = 0;
    let h1 = "";
    let dupes: string[] = [];
    let images: string[] = [];
    try {
      const res = await page.goto(`${base}${route}`, {
        waitUntil: "domcontentloaded",
        timeout: 30_000,
      });
      status = res?.status() ?? 0;
      // Client-rendered pages (e.g. /reviews) need a moment for the H1.
      await page
        .locator("h1")
        .first()
        .waitFor({ state: "attached", timeout: 15_000 })
        .catch(() => undefined);
      const data = await page.evaluate(() => {
        const heads = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].map((h) => ({
          tag: h.tagName.toUpperCase(),
          text: (h.textContent || "").replace(/\s+/g, " ").trim(),
        }));
        const h1s = heads.filter((h) => h.tag === "H1");
        const texts = heads.map((h) => h.text).filter(Boolean);
        const imgs = [...document.querySelectorAll("main img, header img")]
          .map((i) => i.getAttribute("src") || "")
          .filter((s) => /^https?:\/\//.test(s) && !/no_thumbnail|avatar|icon/i.test(s));
        return { h1s: h1s.map((h) => h.text), dupes: [...new Set(texts.filter((t, i) => texts.indexOf(t) !== i))], imgs };
      });
      h1Count = data.h1s.length;
      h1 = data.h1s.length === 1 ? data.h1s[0] : data.h1s.join(" | ");
      dupes = data.dupes;
      images = data.imgs.slice(0, 10);
    } catch (e) {
      h1 = `eroare: ${e instanceof Error ? e.message : e}`;
    }
    let broken = 0;
    for (const src of images) {
      if (!(await imageOk(src))) broken++;
    }
    report.routes.push({
      route,
      status,
      h1Count,
      h1,
      dupes,
      images: images.length,
      brokenImages: broken,
    });
  }

  await context.close();

  // Shop adapters: two representative queries.
  const shopMap = new Map<string, { status: "ok" | "error"; count: number }>();
  for (const q of ["memorie DDR4", "SSD 512GB"]) {
    const res = await searchAllShops(q);
    for (const s of res.shops) {
      const cur = shopMap.get(s.id) ?? { status: "ok" as const, count: 0 };
      cur.count += s.count;
      if (s.status === "error") cur.status = "error";
      shopMap.set(s.id, cur);
    }
  }
  report.shops = ADAPTER_SHOPS.map((s) => ({
    name: s.name,
    status: shopMap.get(s.id)?.status ?? "error",
    count: shopMap.get(s.id)?.count ?? 0,
  }));

  return report;
}

function verdict(r: EnvReport): { ok: boolean; detail: string; fatal: boolean } {
  if (r.unreachable) return { ok: false, detail: "site inaccesibil", fatal: true };
  const bad = r.routes.filter(
    (x) => x.status >= 400 || x.dupes.length > 0 || x.h1Count !== 1,
  );
  if (bad.length > 0)
    return { ok: false, detail: `${bad.length} rută/rute cu probleme de heading/status`, fatal: true };
  const broken = r.routes.reduce((n, x) => n + x.brokenImages, 0);
  if (broken > 0) return { ok: false, detail: `${broken} imagine/imagini rupte`, fatal: false };
  const down = r.shops.filter((s) => s.status === "error").length;
  if (down > 0) return { ok: false, detail: `${down} magazin/magazine indisponibile`, fatal: false };
  return { ok: true, detail: "totul OK", fatal: false };
}

async function main() {
  const arg = process.argv.find((a) => a.startsWith("--env="))?.split("=")[1];
  const envs: Record<string, EnvName[]> = {
    production: ["production"],
    staging: ["staging"],
    both: ["production", "staging"],
  };
  const selected = envs[arg ?? "both"] ?? ["production", "staging"];

  const browser = await chromium.launch();
  const lines: string[] = [
    `# 🔎 Diagnostics — ${new Date().toISOString().slice(0, 19).replace("T", " ")} UTC`,
    "",
  ];
  let fatal = false;

  for (const env of selected) {
    const r = await checkEnv(browser, env);
    const v = verdict(r);
    if (v.fatal) fatal = true;
    const icon = v.ok ? "✅" : v.fatal ? "🔴" : "🟡";
    lines.push(`## ${icon} ${r.env} — ${r.base} (versiune: \`${r.version}\`)`);
    lines.push("");
    if (r.unreachable) {
      lines.push("🔴 Site-ul nu răspunde (eroare de rețea / status >= 400).");
      lines.push("");
      continue;
    }
    lines.push("| Rută | Status | H1 | Duplicate | Imagini |");
    lines.push("|---|---|---|---|---|");
    for (const x of r.routes) {
      const st = x.status >= 200 && x.status < 400 ? "🟢" : "🔴";
      const h1Cell = x.h1Count === 1 ? x.h1 : `🔴 count=${x.h1Count} ${x.h1 || ""}`;
      lines.push(
        `| \`${x.route}\` | ${st} ${x.status || "—"} | ${h1Cell || "—"} | ${
          x.dupes.length ? x.dupes.join(", ") : "—"
        } | ${x.brokenImages > 0 ? `🔴 ${x.brokenImages}/${x.images}` : `${x.images} ok`} |`,
      );
    }
    lines.push("");
    lines.push("**Magazine (Caută componente):**");
    lines.push("");
    lines.push("| Magazin | Status | Rezultate (2 căutări) |");
    lines.push("|---|---|---|");
    for (const s of r.shops) {
      lines.push(`| ${s.name} | ${s.status === "ok" ? "🟢 ok" : "🔴 error"} | ${s.count} |`);
    }
    lines.push("");
    lines.push(`**Verdict: ${icon} ${v.detail}**`);
    lines.push("");
  }

  await browser.close();

  const md = lines.join("\n");
  console.log(md);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const { appendFileSync } = await import("node:fs");
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n");
  }
  if (fatal) {
    console.error("Diagnostics: probleme critice detectate (vezi sumar).");
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
