"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Trash2, Upload, FileBox, Loader2 } from "lucide-react";
import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuth } from "@/app/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { DeleteConfirmModal } from "@/components/service/DeleteConfirmModal";

type Build = {
  id: string;
  version: string;
  release_notes: string | null;
  file_name: string;
  file_type: "exe" | "msi";
  file_size: number;
  download_count: number;
  created_at: string;
};

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

function BuildsPageContent() {
  const { role } = useAuth();
  const isAdmin = role === "admin";

  const [builds, setBuilds] = useState<Build[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Upload form (admin)
  const [file, setFile] = useState<File | null>(null);
  const [version, setVersion] = useState("");
  const [releaseNotes, setReleaseNotes] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Download / delete state
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Build | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchBuilds = useCallback(async () => {
    const { data, error } = await supabase
      .from("builds")
      .select(
        "id, version, release_notes, file_name, file_type, file_size, download_count, created_at"
      )
      .order("created_at", { ascending: false });
    if (error) {
      setLoadError("Nu am putut încărca build-urile.");
      console.error("Fetch builds error:", error);
    } else {
      setBuilds((data as Build[]) || []);
      setLoadError(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchBuilds();
  }, [fetchBuilds]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    if (!file) {
      setUploadError("Selectează un fișier .exe sau .msi.");
      return;
    }
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext !== "exe" && ext !== "msi") {
      setUploadError("Doar fișiere .exe sau .msi sunt permise.");
      return;
    }
    if (!version.trim()) {
      setUploadError("Completează versiunea.");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("version", version.trim());
      formData.append("release_notes", releaseNotes.trim());

      const res = await fetch("/api/builds/upload", {
        method: "POST",
        body: formData,
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setUploadError(body.error || "Upload eșuat.");
        return;
      }
      setFile(null);
      setVersion("");
      setReleaseNotes("");
      await fetchBuilds();
    } catch {
      setUploadError("Upload eșuat. Încearcă din nou.");
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (build: Build) => {
    setDownloadingId(build.id);
    try {
      const res = await fetch(`/api/builds/${build.id}/download`, {
        method: "POST",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.url) {
        alert(body.error || "Download eșuat.");
        return;
      }
      // Optimistic counter update, then trigger the download
      setBuilds((prev) =>
        prev.map((b) =>
          b.id === build.id ? { ...b, download_count: b.download_count + 1 } : b
        )
      );
      window.location.assign(body.url);
    } catch {
      alert("Download eșuat. Încearcă din nou.");
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/builds/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        alert("Ștergere eșuată.");
        return;
      }
      setBuilds((prev) => prev.filter((b) => b.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch {
      alert("Ștergere eșuată.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center gap-3">
          <FileBox className="h-7 w-7 text-blue-400" />
          <div>
            <h1 className="text-2xl font-bold text-white">Build-uri</h1>
            <p className="text-sm text-gray-400">
              Descarcă ultima versiune a aplicației
              {isAdmin && " sau încarcă una nouă"}
            </p>
          </div>
        </div>

        {/* Admin upload form */}
        {isAdmin && (
          <form
            onSubmit={handleUpload}
            className="rounded-xl border border-gray-800 bg-gray-900 p-5 space-y-4"
          >
            <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
              <Upload className="h-5 w-5 text-blue-400" />
              Încarcă build nou
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm text-gray-400">
                  Versiune *
                </label>
                <input
                  type="text"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  placeholder="ex: 1.2.0"
                  className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-400">
                  Fișier (.exe / .msi, max 1 GB) *
                </label>
                <input
                  type="file"
                  accept=".exe,.msi"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-1.5 text-sm text-gray-300 file:mr-3 file:rounded file:border-0 file:bg-gray-700 file:px-3 file:py-1 file:text-gray-200"
                />
                {file && (
                  <p className="mt-1 text-xs text-gray-500">
                    {file.name} ({formatSize(file.size)})
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm text-gray-400">
                Note de lansare (opțional)
              </label>
              <textarea
                value={releaseNotes}
                onChange={(e) => setReleaseNotes(e.target.value)}
                rows={3}
                placeholder="Ce aduce versiunea nouă..."
                className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            {uploadError && (
              <p className="text-sm text-red-400">{uploadError}</p>
            )}

            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {uploading ? "Se încarcă..." : "Urcă build"}
            </button>
          </form>
        )}

        {/* Builds list */}
        {loading ? (
          <div className="flex items-center gap-2 text-gray-400">
            <Loader2 className="h-5 w-5 animate-spin" />
            Se încarcă build-urile...
          </div>
        ) : loadError ? (
          <p className="text-red-400">{loadError}</p>
        ) : builds.length === 0 ? (
          <div className="rounded-xl border border-gray-800 bg-gray-900 p-8 text-center text-gray-400">
            Nu există build-uri încă.
          </div>
        ) : (
          <ul className="space-y-3">
            {builds.map((build, index) => (
              <li
                key={build.id}
                className="rounded-xl border border-gray-800 bg-gray-900 p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-semibold text-white">
                        v{build.version}
                      </h3>
                      {index === 0 && (
                        <span className="rounded-full bg-green-900/60 px-2 py-0.5 text-xs font-medium text-green-400 border border-green-800">
                          cel mai nou
                        </span>
                      )}
                      <span className="rounded bg-gray-800 px-2 py-0.5 text-xs uppercase text-gray-400">
                        .{build.file_type}
                      </span>
                    </div>
                    {build.release_notes && (
                      <p className="mt-1 whitespace-pre-wrap text-sm text-gray-300">
                        {build.release_notes}
                      </p>
                    )}
                    <p className="mt-2 text-xs text-gray-500">
                      {build.file_name} · {formatSize(build.file_size)} ·{" "}
                      {new Date(build.created_at).toLocaleDateString("ro-RO", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                      {" · "}
                      <span
                        className="inline-flex items-center gap-1 text-gray-400"
                        title="Descărcări efectuate"
                      >
                        <Download className="h-3 w-3" />
                        {build.download_count} descărcări
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleDownload(build)}
                      disabled={downloadingId === build.id}
                      className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
                    >
                      {downloadingId === build.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Download className="h-4 w-4" />
                      )}
                      Descarcă
                    </button>
                    {isAdmin && (
                      <button
                        onClick={() => setDeleteTarget(build)}
                        className="inline-flex items-center rounded-lg border border-red-900 bg-red-950/50 p-2 text-red-400 hover:bg-red-900/50"
                        title="Șterge build"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <DeleteConfirmModal
        show={!!deleteTarget}
        title="Ștergi build-ul?"
        message={
          deleteTarget
            ? `Build-ul v${deleteTarget.version} (${deleteTarget.file_name}) va fi șters definitiv, împreună cu fișierul.`
            : ""
        }
        confirmLabel="Șterge"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export default function BuildsPage() {
  return (
    // adminMenuKey gates admins only (see ProtectedRoute): an admin without
    // the "builds" key is redirected, while regular users always keep access
    // so they can download builds.
    <ProtectedRoute adminMenuKey="builds">
      <BuildsPageContent />
    </ProtectedRoute>
  );
}