import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.PLAYWRIGHT_SUPABASE_URL;
const serviceRoleKey = process.env.PLAYWRIGHT_SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error(
    "Missing PLAYWRIGHT_SUPABASE_URL or PLAYWRIGHT_SUPABASE_SERVICE_ROLE_KEY"
  );
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

/**
 * Delete reviews sent from a given email. Used before logged-user submit
 * tests so the API anti-spam check (max 1 review / 10 min / email in
 * app/api/reviews/submit/route.ts) does not reject consecutive submits
 * from the same test account.
 */
export async function cleanupReviewsByEmail(email: string) {
  const { error } = await supabase
    .from("reviews")
    .delete()
    .eq("email", email);

  if (error) {
    throw new Error(`Failed to cleanup test reviews by email: ${error.message}`);
  }
}

export async function cleanupPlaywrightReviews(prefix = "PW") {
  const { error } = await supabase
    .from("reviews")
    .delete()
    .or(`comment.ilike.${prefix}%,display_name.ilike.${prefix}%`);

  if (error) {
    throw new Error(`Failed to cleanup test reviews: ${error.message}`);
  }
}