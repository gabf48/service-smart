import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * Signout server-side.
 *
 * Session cookies set by middleware/SSR (@supabase/ssr) can include an
 * HttpOnly chunk that the browser's JS cannot delete. A client-side
 * supabase.auth.signOut({ scope: "local" }) therefore cannot always clear
 * the full session — the middleware would refresh it back on the next
 * navigation. This route clears the cookies from the server side (scoped to
 * THIS device only; other devices/sessions of the account stay valid).
 */
export async function POST() {
  try {
    const supabase = await createServerSupabaseClient();
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // Even if the server call fails, the client clears its local session.
  }
  return NextResponse.json({ ok: true });
}