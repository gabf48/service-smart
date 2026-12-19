"use client";

import { useRef, useState } from "react";
import { UploadCloud, ImagePlus, X, Loader2, FileImage } from "lucide-react";
import type { ServiceDevice } from "@/lib/service/types";

interface PhotoUploadFormProps {
  devices: ServiceDevice[];
  selectedDeviceId: string | null;
  onDeviceChange: (deviceId: string | null) => void;
  uploading: boolean;
  onSubmit: (files: File[]) => Promise<void>;
}

function formatSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

export function PhotoUploadForm({
  devices,
  selectedDeviceId,
  onDeviceChange,
  uploading,
  onSubmit,
}: PhotoUploadFormProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const addFiles = (list: FileList | File[]) => {
    const incoming = Array.from(list).filter(
      (f) => f instanceof File && f.name !== "" && f.size > 0 && f.type.startsWith("image/")
    );
    if (incoming.length === 0) return;
    setFiles((prev) => {
      const next = [...prev];
      for (const f of incoming) {
        if (!next.some((p) => p.name === f.name && p.size === f.size)) next.push(f);
      }
      return next;
    });
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (files.length === 0 || uploading) return;
    await onSubmit(files);
    setFiles([]);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <form onSubmit={handleSubmit} className="p-4 space-y-4 border-t border-gray-700" data-testid="service-photos-upload-form">
      <div>
        <label className="block text-sm text-gray-400 mb-1">Asociază la dispozitiv</label>
        <select
          value={selectedDeviceId || ""}
          onChange={(e) => onDeviceChange(e.target.value || null)}
          className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white"
          data-testid="service-photos-device-select"
        >
          <option value="">Fără dispozitiv</option>
          {devices.map((d) => (
            <option key={d.id} value={d.id}>📱 {d.model}</option>
          ))}
        </select>
      </div>

      {/* Drop zone */}
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          addFiles(e.dataTransfer.files);
        }}
        className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-all ${
          dragOver
            ? "border-blue-500 bg-blue-500/10 scale-[1.01]"
            : "border-gray-600 bg-gray-800/40 hover:border-gray-500 hover:bg-gray-800/60"
        }`}
        data-testid="service-photos-dropzone"
      >
        <div className="flex flex-col items-center gap-2 pointer-events-none">
          <div className="p-3 rounded-full bg-blue-600/20">
            <UploadCloud className="w-7 h-7 text-blue-400" />
          </div>
          <p className="text-sm text-gray-300 font-medium">
            Trage pozele aici sau apasă pentru a selecta
          </p>
          <p className="text-xs text-gray-500">PNG, JPG, WEBP, GIF · max 50 MB / poză</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          name="photos"
          multiple
          accept="image/*"
          className="hidden"
          onChange={(e) => e.target.files && addFiles(e.target.files)}
          data-testid="service-photos-file-input"
        />
      </div>

      {/* Selected files */}
      {files.length > 0 && (
        <div className="space-y-2" data-testid="service-photos-file-list">
          {files.map((f, i) => (
            <div
              key={`${f.name}-${f.size}-${i}`}
              className="flex items-center gap-3 px-3 py-2 bg-gray-800 rounded-lg border border-gray-700"
            >
              <FileImage className="w-4 h-4 text-blue-400 flex-shrink-0" />
              <span className="text-sm text-gray-300 truncate flex-1">{f.name}</span>
              <span className="text-xs text-gray-500 flex-shrink-0">{formatSize(f.size)}</span>
              <button
                type="button"
                onClick={() => removeFile(i)}
                className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-red-400 transition-colors"
                title="Elimină fișierul"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Submit */}
      <button
        type="submit"
        disabled={uploading || files.length === 0}
        className="w-full py-3 rounded-xl font-medium text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:from-gray-700 disabled:to-gray-700 disabled:text-gray-400 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 disabled:shadow-none"
        data-testid="service-photos-submit-btn"
      >
        {uploading ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            Se încarcă...
          </>
        ) : (
          <>
            <ImagePlus className="w-5 h-5" />
            Salvează pozele{files.length > 0 ? ` (${files.length})` : ""}
          </>
        )}
      </button>
    </form>
  );
}