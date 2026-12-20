import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getServiceRoleClient } from "@/lib/service/supabase";

/**
 * Download an app build: generates a short-lived signed URL from the private
 * `builds` bucket and increments the download counter. Requires a logged-in
 * user (any role).
 */
export async function POST(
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

  const { data: build, error } = await admin
    .from("builds")
    .select("id, storage_path")
    .eq("id", id)
    .single();
  if (error || !build) {
    return NextResponse.json({ error: "Build inexistent" }, { status: 404 });
  }

  const { data: signed, error: signError } = await admin.storage
    .from("builds")
    .createSignedUrl(build.storage_path, 60 * 5);
  if (signError || !signed?.signedUrl) {
    console.error("Build sign error:", signError);
    return NextResponse.json({ error: "Generare link eșuată" }, { status: 500 });
  }

  const { error: rpcError } = await supabase.rpc(
    "increment_build_download_count",
    { build_id: build.id }
  );
  if (rpcError) {
    console.error("Build download counter error:", rpcError);
  }

  return NextResponse.json({ ok: true, url: signed.signedUrl });
}