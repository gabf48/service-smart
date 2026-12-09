#!/usr/bin/env node
/**
 * Post-test cleanup: deletes reviews created by the automated Playwright
 * guest tests (author display name matching "Playwright%" — the guest spec
 * submits as "Playwright Guest <timestamp>" — or comment matching
 * "Automated guest review%").
 *
 * Runs automatically at the end of every Playwright run via
 * tests/e2e/global.teardown.ts, and can also be run manually:
 *   npm run test:e2e:post-cleanup            # delete matching reviews
 *   npm run test:e2e:post-cleanup -- --dry-run   # only count, delete nothing
 *
 * Credentials are read at runtime from .env.playwright (falling back to
 * .env.local) and are never printed.
 */
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config({ path: ".env.playwright" });
dotenv.config({ path: ".env.local" });

// Explicit POST_CLEANUP_* vars win first, so the script can be pointed at a
// different project (e.g. production) on purpose:
//   POST_CLEANUP_SUPABASE_URL=https://<live-host> \
//   POST_CLEANUP_SUPABASE_SERVICE_ROLE_KEY=<live service role key> \
//   node scripts/post-test-cleanup-reviews.mjs --dry-run
const url =
  process.env.POST_CLEANUP_SUPABASE_URL ||
  process.env.PLAYWRIGHT_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey =
  process.env.POST_CLEANUP_SUPABASE_SERVICE_ROLE_KEY ||
  process.env.PLAYWRIGHT_SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  console.error(
    "Missing Supabase URL or service-role key in .env.playwright / .env.local"
  );
  process.exit(1);
}

const dryRun = process.argv.includes("--dry-run");

const supabase = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// display_name covers guest submits ("Playwright Guest <ts>");
// the comment pattern is the same test's marker text.
const OR_FILTER =
  'display_name.ilike.Playwright%,comment.ilike."Automated guest review%"';

async function countMatching() {
  const { count, error } = await supabase
    .from("reviews")
    .select("id", { count: "exact", head: true })
    .or(OR_FILTER);
  if (error) throw new Error(`Count failed: ${error.message}`);
  return count ?? 0;
}

async function countTotal() {
  const { count, error } = await supabase
    .from("reviews")
    .select("id", { count: "exact", head: true });
  if (error) throw new Error(`Total count failed: ${error.message}`);
  return count ?? 0;
}

const host = new URL(url).host;
const before = await countMatching();
const totalBefore = await countTotal();
console.log(
  `[post-test-cleanup] host=${host} totalReviews=${totalBefore} matchingTestReviews=${before}`
);

if (dryRun) {
  console.log("[post-test-cleanup] --dry-run: nothing deleted.");
  process.exit(0);
}

if (before === 0) {
  console.log("[post-test-cleanup] Nothing to delete.");
  process.exit(0);
}

const { data: deleted, error } = await supabase
  .from("reviews")
  .delete()
  .or(OR_FILTER)
  .select("id");

if (error) {
  console.error(`[post-test-cleanup] Delete failed: ${error.message}`);
  process.exit(1);
}

const remaining = await countMatching();
const totalAfter = await countTotal();
console.log(
  `[post-test-cleanup] deleted=${deleted?.length ?? "?"} remainingMatching=${remaining} totalReviews=${totalAfter}`
);

if (remaining !== 0) {
  // One retry sweep in case a parallel test inserted during the first pass.
  await supabase.from("reviews").delete().or(OR_FILTER);
  const afterRetry = await countMatching();
  console.log(
    `[post-test-cleanup] retry sweep done, remainingMatching=${afterRetry}`
  );
  if (afterRetry !== 0) process.exit(1);
}
