// Creates (or resets) dedicated E2E test users in a Supabase project and
// verifies they can sign in. Credentials come from the environment only;
// passwords are never printed.
//
// Env:
//   SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL)
//   SUPABASE_SERVICE_ROLE_KEY
//   TEST_ADMIN_EMAIL / TEST_ADMIN_PASSWORD
//   TEST_USER_EMAIL  / TEST_USER_PASSWORD
//
// Usage (staging, local):   set -a; source /tmp/test-users.env; node scripts/create-test-users.mjs
// Usage (production, CI):   see .github/workflows/temp-create-test-users.yml
import { config as loadEnv } from "dotenv";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

// Local runs pick up .env.local (staging); CI injects env directly and this
// is a harmless no-op. Existing process env always wins (dotenv default).
loadEnv({ path: fileURLToPath(new URL("../.env.local", import.meta.url)), quiet: true });

const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const users = [
  { label: "admin", email: process.env.TEST_ADMIN_EMAIL, password: process.env.TEST_ADMIN_PASSWORD, role: "admin" },
  { label: "user", email: process.env.TEST_USER_EMAIL, password: process.env.TEST_USER_PASSWORD, role: "user" },
];

if (!url || !serviceRoleKey || users.some((u) => !u.email || !u.password)) {
  console.error("[create-test-users] Missing required env (URL, service role key, test emails/passwords)");
  process.exit(1);
}

const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false } });
const host = new URL(url).host;
console.log(`[create-test-users] host=${host}`);

async function ensureAuthUser({ email, password }) {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (!error) return data.user;

  // Already exists -> look it up and reset its password.
  const { data: list, error: listError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listError) throw new Error(`listUsers failed: ${listError.message}`);
  const existing = list.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (!existing) throw new Error(`createUser failed and user not found: ${error.message}`);

  const { data: updated, error: updError } = await admin.auth.admin.updateUserById(existing.id, {
    password,
    email_confirm: true,
  });
  if (updError) throw new Error(`updateUserById failed: ${updError.message}`);
  return updated.user;
}

let ok = true;
for (const u of users) {
  try {
    const authUser = await ensureAuthUser(u);

    const { error: profError } = await admin
      .from("profiles")
      .upsert({ id: authUser.id, email: u.email, role: u.role, is_active: true }, { onConflict: "id" });
    if (profError) throw new Error(`profiles upsert failed: ${profError.message}`);

    // Verify a real sign-in works with the new credentials.
    const verify = createClient(url, serviceRoleKey, { auth: { persistSession: false } });
    const { data: session, error: signInError } = await verify.auth.signInWithPassword({
      email: u.email,
      password: u.password,
    });
    if (signInError || !session.user) {
      throw new Error(`sign-in verification failed: ${signInError?.message ?? "no session"}`);
    }

    console.log(`[create-test-users] ${u.label} email=${u.email} role=${u.role} sign-in=OK`);
  } catch (e) {
    ok = false;
    console.error(`[create-test-users] ${u.label} email=${u.email} FAILED: ${e.message}`);
  }
}

process.exit(ok ? 0 : 1);
