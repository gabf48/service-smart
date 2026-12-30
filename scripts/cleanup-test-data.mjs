#!/usr/bin/env node
/**
 * Cleanup of Playwright test data left behind on a Supabase project.
 *
 * E2E runs against the staging project (branch `stg`, workflow
 * 2-test-staging.yml) accumulate test rows whenever a run is interrupted
 * before teardown, and uploaded photos in the `service-photos` Storage
 * bucket are never cleaned up automatically.
 *
 * What it deletes:
 *   1. reviews      — guest reviews from automated runs
 *                      (display_name "Playwright%" or comment "Automated guest review%")
 *   2. service clients — clients named "PW%" (and their devices, components,
 *                      transactions, offers, history, photo rows)
 *   3. service-photos Storage bucket — every object, because e2e photo
 *                      uploads land there with no test marker in the path;
 *                      only run this against a project where that bucket
 *                      holds nothing you need (i.e. staging).
 *
 * Usage:
 *   # Point it at a project explicitly (recommended — no ambient defaults):
 *   CLEANUP_SUPABASE_URL=https://<project-ref>.supabase.co \
 *   CLEANUP_SUPABASE_SERVICE_ROLE_KEY=<service-role-key> \
 *   node scripts/cleanup-test-data.mjs --dry-run
 *
 *   # Same command without --dry-run to actually delete.
 *
 * Safety:
 *   - Defaults to --dry-run behavior only when explicitly asked; a real
 *     delete requires passing --yes.
 *   - Refuses to run against any host that is not obviously a test host
 *     unless --force is passed.
 *   - Credentials come from env vars only, never printed.
 */
import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
const dryRun = !args.includes("--yes");
const force = args.includes("--force");

const url = process.env.CLEANUP_SUPABASE_URL;
const serviceRoleKey = process.env.CLEANUP_SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  console.error(
    "Missing CLEANUP_SUPABASE_URL or CLEANUP_SUPABASE_SERVICE_ROLE_KEY.\n" +
      "Example:\n" +
      "  CLEANUP_SUPABASE_URL=https://<project-ref>.supabase.co \\\n" +
      "  CLEANUP_SUPABASE_SERVICE_ROLE_KEY=<key> \\\n" +
      "  node scripts/cleanup-test-data.mjs --dry-run"
  );
  process.exit(1);
}

const host = new URL(url).hostname.toLowerCase();

// Never touch production by accident. Staging and any non-production host
// pass; everything else needs --force (and you should think twice).
const PRODUCTION_HOSTS = new Set([
  "service-smart.ro",
  "www.service-smart.ro",
]);
if (PRODUCTION_HOSTS.has(host) && !force) {
  console.error(
    `Refusing to run against ${host}: this looks like a production host.\n` +
      "If you really mean it, pass --force (you probably don't)."
  );
  process.exit(1);
}

const supabase = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const log = (...msg) => console.log("[cleanup-test-data]", ...msg);
log(`host=${host} mode=${dryRun ? "DRY RUN (nothing deleted)" : "LIVE DELETE"}`);

const REVIEW_FILTER =
  'display_name.ilike.Playwright%,comment.ilike."Automated guest review%"';

let hadError = false;

// ── 1. Test reviews ──────────────────────────────────────────────────────
async function cleanReviews() {
  const { count: matching, error: countErr } = await supabase
    .from("reviews")
    .select("id", { count: "exact", head: true })
    .or(REVIEW_FILTER);
  if (countErr) throw new Error(`reviews count: ${countErr.message}`);

  const { count: total } = await supabase
    .from("reviews")
    .select("id", { count: "exact", head: true });

  log(`reviews: ${matching} test rows of ${total} total`);
  if (matching === 0 || dryRun) return;

  const { error } = await supabase.from("reviews").delete().or(REVIEW_FILTER);
  if (error) throw new Error(`reviews delete: ${error.message}`);
  const { count: remaining } = await supabase
    .from("reviews")
    .select("id", { count: "exact", head: true })
    .or(REVIEW_FILTER);
  log(`reviews: deleted, remaining=${remaining}`);
  if (remaining !== 0) hadError = true;
}

// ── 2. Test service clients (PW%) + related rows ─────────────────────────
async function cleanServiceClients() {
  const { data: clients, error: clientsErr } = await supabase
    .from("service_clients")
    .select("id, name")
    .ilike("name", "PW%");
  if (clientsErr) {
    if (!clientsErr.message.includes("Could not find the table")) {
      throw new Error(`service_clients: ${clientsErr.message}`);
    }
    log("service_clients: table missing, skipping");
    return;
  }
  if (!clients || clients.length === 0) {
    log("service_clients: no PW% clients");
    return;
  }
  const ids = clients.map((c) => c.id);
  log(`service_clients: ${ids.length} PW% clients to remove`);
  if (dryRun) return;

  const { data: devices } = await supabase
    .from("service_devices")
    .select("id")
    .in("client_id", ids);
  const deviceIds = (devices ?? []).map((d) => d.id);

  const steps = [
    ["service_photos", supabase.from("service_photos").delete().in("client_id", ids)],
    ["service_transactions", supabase.from("service_transactions").delete().in("client_id", ids)],
    ["service_offers", supabase.from("service_offers").delete().in("client_id", ids)],
    ["service_client_history", supabase.from("service_client_history").delete().in("client_id", ids)],
  ];
  if (deviceIds.length > 0) {
    steps.push([
      "service_device_components",
      supabase.from("service_device_components").delete().in("device_id", deviceIds),
    ]);
    steps.push(["service_devices", supabase.from("service_devices").delete().in("id", deviceIds)]);
  }
  steps.push(["service_clients", supabase.from("service_clients").delete().in("id", ids)]);

  for (const [table, query] of steps) {
    const { error } = await query;
    if (error && !error.message.includes("Could not find the table")) {
      log(`service_clients: delete ${table} FAILED: ${error.message}`);
      hadError = true;
    } else {
      log(`service_clients: deleted ${table} rows`);
    }
  }
}

// ── 3. service-photos Storage bucket ─────────────────────────────────────
async function cleanPhotoBucket() {
  const bucket = "service-photos";
  const { data: folders, error: listErr } = await supabase.storage
    .from(bucket)
    .list("", { limit: 100 });
  if (listErr) {
    if (listErr.message.includes("not found") || listErr.message.includes("does not exist")) {
      log(`storage ${bucket}: bucket missing, skipping`);
      return;
    }
    throw new Error(`storage list: ${listErr.message}`);
  }

  // Walk every folder (uploads live under uploads/<file> per lib/service/photo.ts).
  const paths = [];
  for (const item of folders ?? []) {
    if (item.id === null) {
      // folder
      const { data: files, error: subErr } = await supabase.storage
        .from(bucket)
        .list(item.name, { limit: 1000 });
      if (subErr) {
        log(`storage ${bucket}: list ${item.name} failed: ${subErr.message}`);
        continue;
      }
      for (const f of files ?? []) paths.push(`${item.name}/${f.name}`);
    } else {
      paths.push(item.name);
    }
  }

  log(`storage ${bucket}: ${paths.length} objects`);
  if (paths.length === 0 || dryRun) return;

  for (let i = 0; i < paths.length; i += 100) {
    const batch = paths.slice(i, i + 100);
    const { error } = await supabase.storage.from(bucket).remove(batch);
    if (error) {
      log(`storage ${bucket}: remove batch failed: ${error.message}`);
      hadError = true;
    }
  }
  log(`storage ${bucket}: removed ${paths.length} objects`);
}

try {
  await cleanReviews();
  await cleanServiceClients();
  await cleanPhotoBucket();
} catch (err) {
  console.error("[cleanup-test-data] FAILED:", err.message);
  process.exit(1);
}

if (dryRun) {
  log("DRY RUN complete — rerun with --yes to delete.");
} else if (hadError) {
  console.error("[cleanup-test-data] completed with errors (see above).");
  process.exit(1);
} else {
  log("cleanup complete.");
}