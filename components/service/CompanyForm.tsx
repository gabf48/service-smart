"use client";

import { useState } from "react";
import { X, Building2, Loader2, Globe, Factory, MapPin, Users } from "lucide-react";
import type { ServiceApplicationCompany, CreateApplicationCompanyInput } from "@/lib/service/types";

interface CompanyFormProps {
  mode: "create" | "edit";
  initialData?: ServiceApplicationCompany;
  onSubmit: (data: CreateApplicationCompanyInput) => Promise<void>;
  onCancel: () => void;
}

const COMPANY_SIZES = [
  { value: "Startup (1-10)", label: "Startup (1-10)" },
  { value: "Mică (11-50)", label: "Mică (11-50)" },
  { value: "Mijlocie (51-200)", label: "Mijlocie (51-200)" },
  { value: "Mare (201-1000)", label: "Mare (201-1000)" },
  { value: "Enterprise (1000+)", label: "Enterprise (1000+)" },
];

export function CompanyForm({
  mode,
  initialData,
  onSubmit,
  onCancel,
}: CompanyFormProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: initialData?.name || "",
    website: initialData?.website || "",
    industry: initialData?.industry || "",
    size: initialData?.size || "",
    location: initialData?.location || "",
    notes: initialData?.notes || "",
  });

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setError("Numele companiei este obligatoriu");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const submitData = {
        ...formData,
        name: formData.name.trim(),
        website: formData.website.trim() || undefined,
        industry: formData.industry.trim() || undefined,
        size: formData.size || undefined,
        location: formData.location.trim() || undefined,
        notes: formData.notes.trim() || undefined,
      };

      await onSubmit(submitData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Eroare la salvarea companiei");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6">
      {error && (
        <div className="mb-4 p-3 bg-red-900/30 border border-red-700 rounded-lg text-red-300 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Name */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Nume companie *</label>
          <div className="relative">
            <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="text"
              value={formData.name}
              onChange={e => handleChange("name", e.target.value)}
              placeholder="ex: Google, Microsoft, StartupXYZ"
              className="w-full px-3 py-2 pl-10 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-green-500"
              required
            />
          </div>
        </div>

        {/* Website */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Website</label>
          <div className="relative">
            <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="url"
              value={formData.website}
              onChange={e => handleChange("website", e.target.value)}
              placeholder="https://company.com"
              className="w-full px-3 py-2 pl-10 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>
        </div>

        {/* Industry */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Industrie</label>
          <div className="relative">
            <Factory className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="text"
              value={formData.industry}
              onChange={e => handleChange("industry", e.target.value)}
              placeholder="ex: Tehnologie, Finanțe, Sănătate, Retail"
              className="w-full px-3 py-2 pl-10 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>
        </div>

        {/* Location & Size */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Locație</label>
            <div className="relative">
              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="text"
                value={formData.location}
                onChange={e => handleChange("location", e.target.value)}
                placeholder="ex: București, Remote, Cluj-Napoca"
                className="w-full px-3 py-2 pl-10 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Dimensiune</label>
            <select
              value={formData.size}
              onChange={e => handleChange("size", e.target.value)}
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-green-500 appearance-none"
            >
              <option value="">Selectează dimensiunea</option>
              {COMPANY_SIZES.map(s => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Notițe</label>
          <textarea
            value={formData.notes}
            onChange={e => handleChange("notes", e.target.value)}
            placeholder="Notițe despre companie..."
            rows={3}
            className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-green-500 resize-y"
          />
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t border-gray-700">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg font-medium transition-colors"
          >
            Anulează
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-green-600/50 text-white rounded-lg font-medium transition-colors flex items-center gap-2"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === "create" ? "Creează companie" : "Salvează modificările"}
          </button>
        </div>
      </form>
    </div>
  );
}