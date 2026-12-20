import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getServiceRoleClient } from "@/lib/service/supabase";

const BUCKET = "builds";
const MAX_FILE_SIZE = 1024 * 1024 * 1024; // 1 GB

/**
 * Admin upload for desktop builds (.exe / .msi).
 * Uploads to the private `builds` bucket via the service role and creates
 * the corresponding `builds` row.
 */
export async function POST(request: NextRequest) {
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

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Formular invalid" }, { status: 400 });
  }

  const file = formData.get("file");
  const version = String(formData.get("version") ?? "").trim();
  const releaseNotes = String(formData.get("release_notes") ?? "").trim() || null;

  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "Fișier lipsă" }, { status: 400 });
  }
  if (!version) {
    return NextResponse.json({ error: "Versiunea este obligatorie" }, { status: 400 });
  }

  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext !== "exe" && ext !== "msi") {
    return NextResponse.json(
      { error: "Doar fișiere .exe sau .msi sunt permise" },
      { status: 400 }
    );
  }
  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: "Fișierul depășește 1 GB" }, { status: 400 });
  }

  const storagePath = `${version.replace(/[^\w.\-]+/g, "_")}/${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await admin.storage
    .from(BUCKET)
    .upload(storagePath, buffer, {
      contentType:
        ext === "exe" ? "application/x-msdownload" : "application/x-msi",
      cacheControl: "3600",
      upsert: false,
    });
  if (uploadError) {
    console.error("Build upload error:", uploadError);
    return NextResponse.json({ error: "Upload eșuat" }, { status: 500 });
  }

  const { data: row, error: dbError } = await admin
    .from("builds")
    .insert({
      version,
      release_notes: releaseNotes,
      file_name: file.name,
      storage_path: storagePath,
      file_type: ext,
      file_size: file.size,
      uploaded_by: user.id,
    })
    .select("id")
    .single();
  if (dbError) {
    await admin.storage.from(BUCKET).remove([storagePath]);
    console.error("Build insert error:", dbError);
    return NextResponse.json({ error: "Înregistrare eșuată" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id: row.id });
}