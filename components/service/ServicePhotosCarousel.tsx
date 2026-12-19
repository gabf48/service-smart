"use client";

import { useState, useCallback, useEffect } from "react";
import { Trash2, Loader2 } from "lucide-react";
import type { ClientDetail, ServicePhoto } from "@/lib/service/types";
import { serviceSupabase } from "@/lib/service/client";
import { PhotoUploadForm } from "./PhotoUploadForm";

interface ServicePhotosCarouselProps {
  client: ClientDetail;
  editMode: boolean;
  onUploadPhotos: (files: File[], deviceId?: string) => Promise<void>;
  onDeletePhoto: (photoId: string, storagePath: string) => Promise<void>;
}

// Descarcă imaginea în flux și raportează progresul real (procente),
// apoi o afișează dintr-un object URL local.
function usePhotoWithProgress(url: string | null) {
  const [src, setSrc] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(false);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    setSrc(null);
    setProgress(0);
    setError(false);

    const controller = new AbortController();

    (async () => {
      try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const total = Number(res.headers.get("content-length")) || 0;
        const reader = res.body?.getReader();

        if (!reader) {
          const blob = await res.blob();
          if (cancelled) return;
          objectUrl = URL.createObjectURL(blob);
          setSrc(objectUrl);
          setProgress(100);
          return;
        }

        const chunks: BlobPart[] = [];
        let received = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          received += value.byteLength;
          if (!cancelled && total > 0) {
            setProgress(Math.min(99, Math.round((received / total) * 100)));
          }
        }
        if (cancelled) return;
        objectUrl = URL.createObjectURL(new Blob(chunks));
        setSrc(objectUrl);
        setProgress(100);
      } catch {
        if (!cancelled) setError(true);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, nonce]);

  return { src, progress, error, reload: () => setNonce((n) => n + 1) };
}

function PhotoThumbnail({
  photo,
  isActive,
  onSelect,
}: {
  photo: ServicePhoto;
  isActive: boolean;
  onSelect: () => void;
}) {
  const url = serviceSupabase.storage.from("service-photos").getPublicUrl(photo.storage_path).data.publicUrl;
  const { src, progress, error } = usePhotoWithProgress(url);
  const deviceLabel = photo.device_model
    ? `📱 ${photo.device_model}`
    : photo.device_id
      ? "📱 Dispozitiv necunoscut"
      : null;

  return (
    <button
      onClick={onSelect}
      className={`flex-shrink-0 w-24 h-24 rounded-lg overflow-hidden border-2 transition-all relative bg-gray-900 ${
        isActive
          ? "border-blue-500 shadow-lg shadow-blue-500/30"
          : "border-transparent hover:border-gray-600"
      }`}
      aria-label={`Poza ${photo.file_name}`}
      aria-current={isActive ? "true" : "false"}
      data-testid={`service-photo-thumb-${photo.id}`}
    >
      {src ? (
        <img
          src={src}
          alt=""
          className="w-full h-full object-cover"
          data-testid={`service-photo-thumb-img-${photo.id}`}
        />
      ) : error ? (
        <div className="absolute inset-0 flex items-center justify-center text-xl" title="Eroare la încărcare">
          ⚠️
        </div>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
          <div className="w-3/4 h-1.5 bg-gray-700 rounded-full overflow-hidden">
            <div
              className={`h-full bg-blue-500 rounded-full ${progress === 0 ? "animate-pulse w-1/3" : ""}`}
              style={progress > 0 ? { width: `${progress}%` } : undefined}
              data-testid={`service-photo-thumb-progress-${photo.id}`}
            />
          </div>
          {progress > 0 && <span className="text-[10px] text-gray-400">{progress}%</span>}
        </div>
      )}
      {deviceLabel && (
        <div className="absolute bottom-0 left-0 right-0 bg-black/70 text-[10px] text-white px-1 py-0.5 truncate" data-testid={`service-photo-thumb-badge-${photo.id}`}>
          {deviceLabel}
        </div>
      )}
    </button>
  );
}

export function ServicePhotosCarousel({
  client,
  editMode,
  onUploadPhotos,
  onDeletePhoto,
}: ServicePhotosCarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showUpload, setShowUpload] = useState(false);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const photos = client.photos || [];
  const devices = client.devices || [];

  // Filter photos by selected device
  const filteredPhotos = selectedDeviceId
    ? photos.filter(p => p.device_id === selectedDeviceId)
    : photos;

  // Index securizat: poate depăsi limita după schimbarea filtrului
  const safeIndex = filteredPhotos.length > 0
    ? Math.min(currentIndex, filteredPhotos.length - 1)
    : 0;
  const currentPhoto = filteredPhotos[safeIndex];
  const photoUrl = currentPhoto
    ? serviceSupabase.storage.from("service-photos").getPublicUrl(currentPhoto.storage_path).data.publicUrl
    : null;

  const mainPhoto = usePhotoWithProgress(photoUrl);

  const handleUpload = async (files: File[]) => {
    if (files.length === 0) return;
    setUploading(true);
    try {
      await onUploadPhotos(files, selectedDeviceId || undefined);
    } finally {
      setUploading(false);
    }
  };

  const currentPhotoId = currentPhoto?.id;
  useEffect(() => {
    setConfirmingDelete(false);
  }, [currentPhotoId]);

  const handleDeletePhoto = async () => {
    if (!currentPhoto || deleting) return;
    setDeleting(true);
    try {
      await onDeletePhoto(currentPhoto.id, currentPhoto.storage_path);
    } finally {
      setDeleting(false);
      setConfirmingDelete(false);
    }
  };

  const goPrev = useCallback(() => {
    setCurrentIndex((i) => Math.max(0, i - 1));
  }, []);

  const goNext = useCallback(() => {
    setCurrentIndex((i) => Math.min(filteredPhotos.length - 1, i + 1));
  }, [filteredPhotos.length]);

  const goTo = useCallback((index: number) => {
    setCurrentIndex(index);
  }, []);

  // Secțiunea de upload e refactorizată ca JSX comun: trebuie randată și în
  // starea "filtru activ, nicio poză pentru dispozitivul selectat", altfel
  // nu poți încărca o poză pentru un dispozitiv care nu are încă niciuna.
  const uploadSection = editMode ? (
    <div>
      <button
        type="button"
        className="cursor-pointer p-3 bg-gray-800/50 rounded-lg border border-gray-700 flex items-center justify-between w-full"
        data-testid="service-photos-upload-toggle"
        onClick={() => setShowUpload((prev) => !prev)}
      >
        <span className="font-medium">📷 Încarcă poze noi</span>
        <span className="text-gray-400">▼</span>
      </button>
      {showUpload && (
        <div className="bg-gray-800/50 rounded-lg border border-gray-700">
          <PhotoUploadForm
            devices={devices}
            selectedDeviceId={selectedDeviceId}
            onDeviceChange={setSelectedDeviceId}
            uploading={uploading}
            onSubmit={handleUpload}
          />
        </div>
      )}
    </div>
  ) : null;

  if (photos.length === 0) {
    return (
      <div className="space-y-4" data-testid="service-photos-empty">
        {editMode && (
          <div className="p-4 bg-gray-800/50 rounded-lg border border-gray-700">
            <h4 className="font-medium mb-3">📷 Încarcă poze</h4>
            <PhotoUploadForm
              devices={devices}
              selectedDeviceId={selectedDeviceId}
              onDeviceChange={setSelectedDeviceId}
              uploading={uploading}
              onSubmit={handleUpload}
            />
          </div>
        )}
        <div className="text-center py-12 text-gray-500">
          <div className="text-4xl mb-2">📷</div>
          <p>Nicio poză încă pentru acest client.</p>
          {editMode && <p className="text-sm mt-2">Completează formularul de mai sus pentru a adăuga poze.</p>}
        </div>
      </div>
    );
  }

  // Filtru activ, dar nicio poză pentru dispozitivul selectat
  if (!currentPhoto) {
    return (
      <div className="space-y-4" data-testid="service-photos-filter-empty">
        {uploadSection}
        <div className="text-center py-12 text-gray-500">
          <div className="text-4xl mb-2">📷</div>
          <p>Nicio poză pentru dispozitivul selectat.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4" data-testid="service-photos-carousel">
      {/* Upload Form */}
      {uploadSection}

      {/* Device Filter */}
      <div className="bg-gray-800/50 rounded-lg border border-gray-700 p-3" data-testid="service-photos-filter">
        <label className="flex items-center gap-3 text-sm">
          <span className="text-gray-400">📱 Filtrează după dispozitiv:</span>
          <select
            value={selectedDeviceId || ""}
            onChange={(e) => setSelectedDeviceId(e.target.value || null)}
            className="px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white"
            data-testid="service-photos-device-filter"
          >
            <option value="">Toate dispozitivele</option>
            {devices.map((d) => (
              <option key={d.id} value={d.id}>📱 {d.model}</option>
            ))}
          </select>
        </label>
      </div>

      {/* Carousel */}
      <div className="bg-gray-800/50 rounded-xl border border-gray-700 overflow-hidden" data-testid="service-photos-carousel-main">
        {/* Navigation */}
        <div className="flex items-center justify-between p-4 border-b border-gray-700" data-testid="service-photos-nav">
          <button
            onClick={goPrev}
            disabled={safeIndex === 0}
            className="p-2 hover:bg-gray-700 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            aria-label="Poza anterioară"
            data-testid="service-photos-prev-btn"
          >
            ◀
          </button>

          <div className="flex-1 text-center" data-testid="service-photos-counter">
            <span className="text-gray-400">Poza {safeIndex + 1} / {filteredPhotos.length}</span>
            {currentPhoto.device_model && (
              <span className="ml-3 px-2 py-0.5 bg-gray-700 rounded text-xs text-gray-300" data-testid="service-photos-device-badge">
                📱 {currentPhoto.device_model}
              </span>
            )}
            {!currentPhoto.device_model && currentPhoto.device_id && (
              <span className="ml-3 px-2 py-0.5 bg-gray-700 rounded text-xs text-gray-500" data-testid="service-photos-device-badge">
                📱 Dispozitiv necunoscut
              </span>
            )}
          </div>

          <button
            onClick={goNext}
            disabled={safeIndex >= filteredPhotos.length - 1}
            className="p-2 hover:bg-gray-700 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            aria-label="Poza următoare"
            data-testid="service-photos-next-btn"
          >
            ▶
          </button>
        </div>

        {/* Main Image */}
        <div className="relative aspect-video bg-gray-900 flex items-center justify-center" data-testid="service-photos-main-image-container">
          {mainPhoto.src ? (
            <img
              src={mainPhoto.src}
              alt={`Poza ${safeIndex + 1}`}
              className="max-w-full max-h-[70vh] object-contain"
              data-testid="service-photos-main-image"
            />
          ) : mainPhoto.error ? (
            <div className="flex flex-col items-center gap-3 text-red-400 text-sm" data-testid="service-photos-main-error">
              <span>⚠️ Eroare la încărcarea pozei</span>
              <button
                type="button"
                onClick={mainPhoto.reload}
                className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 rounded-lg text-white text-xs"
                data-testid="service-photos-retry-btn"
              >
                Reîncearcă
              </button>
            </div>
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3" data-testid="service-photos-main-loading">
              <div className="w-2/3 max-w-sm h-2 bg-gray-700 rounded-full overflow-hidden">
                <div
                  className={`h-full bg-blue-500 rounded-full transition-[width] duration-150 ${mainPhoto.progress === 0 ? "animate-pulse w-1/3" : ""}`}
                  style={mainPhoto.progress > 0 ? { width: `${mainPhoto.progress}%` } : undefined}
                  data-testid="service-photos-progress-bar"
                />
              </div>
              <span className="text-sm text-gray-400">
                Se încarcă poza{mainPhoto.progress > 0 ? `… ${mainPhoto.progress}%` : "…"}
              </span>
            </div>
          )}
          {editMode && (
            <div className="absolute top-4 right-4 flex items-center gap-2">
              {confirmingDelete ? (
                <>
                  <span className="px-2.5 py-1.5 rounded-lg bg-black/60 backdrop-blur-sm text-white text-xs font-medium shadow-lg">
                    Sigur vrei să ștergi?
                  </span>
                  <button
                    onClick={handleDeletePhoto}
                    disabled={deleting}
                    className="px-3 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white text-sm font-medium shadow-lg transition-colors flex items-center gap-1.5"
                    data-testid="service-photos-delete-confirm"
                  >
                    {deleting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                    {deleting ? "Se șterge..." : "Șterge"}
                  </button>
                  <button
                    onClick={() => setConfirmingDelete(false)}
                    disabled={deleting}
                    className="px-3 py-2 rounded-lg bg-gray-700/90 hover:bg-gray-600 disabled:opacity-60 text-white text-sm font-medium shadow-lg transition-colors"
                    data-testid="service-photos-delete-cancel"
                  >
                    Anulare
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setConfirmingDelete(true)}
                  className="p-2.5 rounded-full bg-black/40 hover:bg-red-600 backdrop-blur-sm text-white/80 hover:text-white transition-all shadow-lg hover:scale-110 active:scale-95"
                  title="Șterge această poză"
                  data-testid="service-photos-delete-btn"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Thumbnail Strip */}
        {filteredPhotos.length > 1 && (
          <div className="p-4 border-t border-gray-700 overflow-x-auto" data-testid="service-photos-thumbnails">
            <div className="flex gap-2 min-w-max">
              {filteredPhotos.map((photo, index) => (
                <PhotoThumbnail
                  key={photo.id}
                  photo={photo}
                  isActive={index === safeIndex}
                  onSelect={() => goTo(index)}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Photo Info */}
      <div className="text-sm text-gray-400" data-testid="service-photos-info">
        <p data-testid="service-photos-file-info">{currentPhoto.file_name} · {formatBytes(currentPhoto.file_size || 0)}</p>
        <p className="mt-1" data-testid="service-photos-upload-date">Încărcată: {formatDateShort(currentPhoto.uploaded_at)}</p>
        <p className="mt-1" data-testid="service-photos-device-info">
          {currentPhoto.device_model && <span className="px-2 py-0.5 bg-gray-700 rounded text-xs">📱 {currentPhoto.device_model}</span>}
          {!currentPhoto.device_model && currentPhoto.device_id && <span className="px-2 py-0.5 bg-gray-700 rounded text-xs text-gray-500">📱 Dispozitiv necunoscut</span>}
        </p>
      </div>
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

function formatDateShort(dateString: string | null | undefined): string {
  if (!dateString) return "—";
  try {
    return new Date(dateString).toLocaleDateString("ro-RO", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateString.split("T")[0] || dateString;
  }
}