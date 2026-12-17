"use client";

import { useState, useEffect, useCallback } from "react";
import { Paperclip, Upload, Download, Trash2, Eye, Loader2, Plus } from "lucide-react";
import type { ServiceApplicationDocument, CreateApplicationDocumentInput } from "@/lib/service/types";
import {
  listApplicationDocuments,
  createApplicationDocument,
  deleteApplicationDocument,
} from "@/lib/service/application";

interface ServiceApplicationDocumentManagerProps {
  applicationId: string;
  clientId: string;
  editMode: boolean;
}

const DOCUMENT_TYPES = [
  { value: "cv", label: "CV", icon: "📄", color: "text-blue-400" },
  { value: "cover_letter", label: "Scrisoare de intenție", icon: "📝", color: "text-green-400" },
  { value: "portfolio", label: "Portofoliu", icon: "🎨", color: "text-purple-400" },
  { value: "certificate", label: "Certificat/Diplomă", icon: "🏆", color: "text-yellow-400" },
  { value: "reference", label: "Recomandare", icon: "✅", color: "text-pink-400" },
  { value: "other", label: "Altul", icon: "📎", color: "text-gray-400" },
] as const;

export function ServiceApplicationDocumentManager({ applicationId, clientId, editMode }: ServiceApplicationDocumentManagerProps) {
  const [documents, setDocuments] = useState<ServiceApplicationDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [uploadForm, setUploadForm] = useState({
    document_type: "cv" as const,
    file_name: "",
    file_url: "",
    file_size: 0,
    mime_type: "",
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const fetchDocuments = useCallback(async () => {
    try {
      setLoading(true);
      const data = await listApplicationDocuments(applicationId);
      setDocuments(data);
    } catch (err) {
      console.error("Failed to fetch documents:", err);
    } finally {
      setLoading(false);
    }
  }, [applicationId]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setUploadForm(prev => ({
        ...prev,
        file_name: file.name,
        file_size: file.size,
        mime_type: file.type,
      }));
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !uploadForm.file_url) return;

    setUploading(true);
    try {
      // In a real app, you'd upload to Supabase Storage first
      // For now, we'll just create the document record with the provided URL as storage_path
      const data: CreateApplicationDocumentInput = {
        application_id: applicationId,
        document_type: uploadForm.document_type,
        file_name: uploadForm.file_name,
        storage_path: uploadForm.file_url,
        file_size: uploadForm.file_size,
        mime_type: uploadForm.mime_type,
      };

      await createApplicationDocument(data);
      setShowUpload(false);
      setUploadForm({ document_type: "cv", file_name: "", file_url: "", file_size: 0, mime_type: "" });
      setSelectedFile(null);
      fetchDocuments();
    } catch (err) {
      console.error("Failed to upload document:", err);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Ștergi acest document?")) return;
    try {
      await deleteApplicationDocument(id);
      fetchDocuments();
    } catch (err) {
      console.error("Failed to delete document:", err);
    }
  };

  const getTypeInfo = (type: string) => {
    return DOCUMENT_TYPES.find(t => t.value === type) || DOCUMENT_TYPES[DOCUMENT_TYPES.length - 1];
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="border-t border-gray-700 pt-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-medium text-white flex items-center gap-2">
          <Paperclip className="w-5 h-5" />
          Documente ({documents.length})
        </h3>
        {editMode && (
          <button
            onClick={() => setShowUpload(true)}
            className="px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors flex items-center gap-1"
          >
            <Plus className="w-4 h-4" /> Adaugă document
          </button>
        )}
      </div>

      {showUpload && (
        <div className="bg-gray-800/50 rounded-lg p-4 mb-4">
          <form onSubmit={handleUpload} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Tip document</label>
                <select
                  value={uploadForm.document_type}
                  onChange={e => setUploadForm(prev => ({ ...prev, document_type: e.target.value as typeof uploadForm.document_type }))}
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {DOCUMENT_TYPES.map(t => (
                    <option key={t.value} value={t.value}>{t.icon} {t.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Link document (URL)</label>
                <input
                  type="url"
                  value={uploadForm.file_url}
                  onChange={e => setUploadForm(prev => ({ ...prev, file_url: e.target.value }))}
                  placeholder="https://drive.google.com/... sau Supabase Storage URL"
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Sau încarcă fișier</label>
              <input
                type="file"
                onChange={handleFileSelect}
                accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg"
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {selectedFile && (
                <p className="text-xs text-gray-400 mt-1">{selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)</p>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => { setShowUpload(false); setUploadForm({ document_type: "cv", file_name: "", file_url: "", file_size: 0, mime_type: "" }); setSelectedFile(null); }}
                className="px-3 py-1.5 text-sm bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
              >
                Anulează
              </button>
              <button
                type="submit"
                disabled={uploading || !uploadForm.file_url}
                className="px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-700 disabled:bg-blue-600/50 text-white rounded-lg transition-colors flex items-center gap-1"
              >
                {uploading && <Loader2 className="w-4 h-4 animate-spin" />}
                Salvează
              </button>
            </div>
          </form>
        </div>
      )}

      {documents.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <Paperclip className="w-12 h-12 mx-auto mb-2 opacity-30" />
          <p>Niciun document încărcat</p>
          {editMode && (
            <button
              onClick={() => setShowUpload(true)}
              className="mt-3 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
            >
              Adaugă primul document
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {documents.map(doc => {
              const typeInfo = getTypeInfo(doc.document_type);
              return (
                <div
                  key={doc.id}
                  className="relative bg-gray-800/50 rounded-lg p-4 border border-gray-700"
                >
                  <div className="flex items-start gap-3">
                    <div className={`p-2 rounded-lg ${typeInfo.color}/10`}>
                      <span className="text-2xl" style={{ color: typeInfo.color.replace("text-", "") }}>{typeInfo.icon}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-white truncate">{doc.file_name}</p>
                      <p className="text-xs text-gray-400 mt-1">{typeInfo.label}</p>
                      {doc.file_size && doc.file_size > 0 && (
                        <p className="text-xs text-gray-500 mt-0.5">{(doc.file_size / 1024).toFixed(1)} KB</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <a
                        href={doc.storage_path}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded transition-colors"
                        title="Deschide"
                      >
                        <Eye className="w-4 h-4" />
                      </a>
                      <a
                        href={doc.storage_path}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded transition-colors"
                        title="Descarcă"
                        download
                      >
                        <Download className="w-4 h-4" />
                      </a>
                      {editMode && (
                        <button
                          onClick={() => handleDelete(doc.id)}
                          className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-gray-700 rounded transition-colors"
                          title="Șterge"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
}