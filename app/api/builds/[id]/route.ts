import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getServiceRoleClient } from "@/lib/service/supabase";

const BUCKET = "builds";

/**
 * Admin delete: removes the build row and its object from the private bucket.
 */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Neautorizat" }, { status: 401 });
  }

  const admin = getServiceRoleClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "admin") {
    return NextResponse.json({ error: "Neautorizat" }, { status: 403 });
  }

  const { data: build, error } = await admin
    .from("builds")
    .select("storage_path")
    .eq("id", id)
    .single();
  if (error || !build) {
    return NextResponse.json({ error: "Build inexistent" }, { status: 404 });
  }

  const { error: dbError } = await admin.from("builds").delete().eq("id", id);
  if (dbError) {
    return NextResponse.json({ error: "Ștergere eșuată" }, { status: 500 });
  }

  await admin.storage.from(BUCKET).remove([build.storage_path]);

  return NextResponse.json({ ok: true });
}