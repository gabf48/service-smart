import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { searchAllShops, type ComponentSearchResponse } from "@/lib/cauta-componente/adapters";
import { buildShortcuts } from "@/lib/cauta-componente/shops";

export const runtime = "nodejs";

const CACHE_TTL_MS = 10 * 60 * 1000;
const cache = new Map<string, { at: number; data: ComponentSearchResponse }>();

async function assertAdmin() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  return profile?.role === "admin" ? user : null;
}

export async function GET(req: Request) {
  try {
    const admin = await assertAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Neautorizat" }, { status: 403 });
    }

    const q = (new URL(req.url).searchParams.get("q") ?? "").trim();
    if (q.length < 2 || q.length > 100) {
      return NextResponse.json(
        { error: "Căutarea trebuie să aibă între 2 și 100 de caractere." },
        { status: 400 }
      );
    }

    const cacheKey = q.toLowerCase();
    const hit = cache.get(cacheKey);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
      return NextResponse.json({ ...hit.data, shortcuts: buildShortcuts(q), cached: true });
    }

    const data = await searchAllShops(q);
    cache.set(cacheKey, { at: Date.now(), data });
    return NextResponse.json({ ...data, shortcuts: buildShortcuts(q), cached: false });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Căutarea a eșuat." },
      { status: 500 }
    );
  }
}
