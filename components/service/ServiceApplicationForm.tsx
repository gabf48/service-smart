"use client";

import { useState, useEffect } from "react";
import { X, Building2, Plus, Loader2, Calendar } from "lucide-react";
import type { ServiceApplicationCompany, ServiceApplicationStage, ServiceApplicationSource, CreateClientApplicationInput, UpdateClientApplicationInput, CreateApplicationCompanyInput } from "@/lib/service/types";
import { createApplicationCompany } from "@/lib/service/application";
import { SALARY_CURRENCIES, salaryConversionsLine } from "@/lib/service/salary";

interface ServiceApplicationFormProps {
  mode: "create" | "edit";
  initialData?: UpdateClientApplicationInput & { id: string };
  companies: ServiceApplicationCompany[];
  stages: ServiceApplicationStage[];
  sources: ServiceApplicationSource[];
  clientId: string;
  onSubmit: (data: CreateClientApplicationInput | { id: string } & UpdateClientApplicationInput) => Promise<void>;
  onCancel: () => void;
  onCompanyCreated?: (company: ServiceApplicationCompany) => void;
}

const CONTRACT_TYPES = [
  { value: "full_time", label: "Full-time" },
  { value: "part_time", label: "Part-time" },
  { value: "contract", label: "Contract" },
  { value: "freelance", label: "Freelance" },
  { value: "internship", label: "Internship" },
];

const WORK_MODES = [
  { value: "onsite", label: "On-site" },
  { value: "remote", label: "Remote" },
  { value: "hybrid", label: "Hybrid" },
];

export function ServiceApplicationForm({
  mode,
  initialData,
  companies,
  stages,
  sources,
  clientId,
  onSubmit,
  onCancel,
  onCompanyCreated,
}: ServiceApplicationFormProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showNewCompany, setShowNewCompany] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState("");

  const [formData, setFormData] = useState({
    company_id: initialData?.company_id || "",
    position_title: initialData?.position_title || "",
    applied_date: initialData?.applied_date ? initialData.applied_date.split("T")[0] : new Date().toISOString().split("T")[0],
    deadline_date: initialData?.deadline_date ? initialData.deadline_date.split("T")[0] : "",
    stage_id: initialData?.stage_id || (stages.find(s => s.sort_order === 1)?.id || ""),
    source_id: initialData?.source_id || "",
    salary_expectation_min: initialData?.salary_expectation_min?.toString() || "",
    salary_expectation_max: initialData?.salary_expectation_max?.toString() || "",
    salary_currency: initialData?.salary_currency || "RON",
    salary_period: initialData?.salary_period || "month",
    contract_type: initialData?.contract_type || "",
    work_mode: initialData?.work_mode || "",
    contact_person: initialData?.contact_person || "",
    contact_email: initialData?.contact_email || "",
    contact_phone: initialData?.contact_phone || "",
    job_url: initialData?.job_url || "",
    job_description: initialData?.job_description || "",
    notes: initialData?.notes || "",
  });

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setError(null);
    // If user switches away from "__new__", hide the new company input
    if (field === "company_id" && value !== "__new__") {
      setShowNewCompany(false);
      setNewCompanyName("");
    }
  };

  const handleNumberChange = (field: "salary_expectation_min" | "salary_expectation_max", value: string) => {
    if (value === "") {
      setFormData(prev => ({ ...prev, [field]: "" }));
      return;
    }
    const numValue = parseInt(value, 10);
    if (!isNaN(numValue)) {
      setFormData(prev => ({ ...prev, [field]: value }));
    }
  };

  const handleCreateCompany = async () => {
    if (!newCompanyName.trim()) return;
    try {
      const companyId = await createApplicationCompany({ name: newCompanyName.trim() });
      // Get the full company details
      const newCompany: ServiceApplicationCompany = {
        id: companyId,
        name: newCompanyName.trim(),
        website: "",
        industry: "",
        size: "",
        location: "",
        notes: "",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      setFormData(prev => ({ ...prev, company_id: companyId }));
      setShowNewCompany(false);
      setNewCompanyName("");
      onCompanyCreated?.(newCompany);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Eroare la crearea companiei");
    }
  };

  const salaryConversions = {
    min: formData.salary_expectation_min ? parseInt(formData.salary_expectation_min, 10) : 0,
    max: formData.salary_expectation_max ? parseInt(formData.salary_expectation_max, 10) : 0,
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.company_id || !formData.position_title) {
      setError("Compania și poziția sunt obligatorii");
      return;
    }
    if (formData.company_id === "__new__") {
      setError("Selectează o companie existentă sau creează una nouă apăsând butonul +");
      return;
    }
    if (!formData.stage_id) {
      setError("Stadiul este obligatoriu");
      return;
    }
    if (!clientId) {
      setError("Nu există niciun client în sistem. Adaugă un client mai întâi.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const submitData = {
        ...formData,
        client_id: clientId,
        // Câmpurile opționale nu trebuie trimise ca "" — colonelo UUID/DATE resping șirul gol
        source_id: formData.source_id || undefined,
        salary_expectation_min: formData.salary_expectation_min ? parseInt(formData.salary_expectation_min, 10) : undefined,
        salary_expectation_max: formData.salary_expectation_max ? parseInt(formData.salary_expectation_max, 10) : undefined,
        salary_currency: formData.salary_currency,
        salary_period: formData.salary_period,
        applied_date: formData.applied_date,
        deadline_date: formData.deadline_date || undefined,
      };

      if (mode === "edit" && initialData?.id) {
        await onSubmit({ id: initialData.id, ...submitData } as { id: string } & UpdateClientApplicationInput);
      } else {
        await onSubmit(submitData as CreateClientApplicationInput);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Eroare la salvarea aplicației");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-semibold text-white">
          {mode === "create" ? "Nouă aplicație" : "Editează aplicație"}
        </h2>
        <button onClick={onCancel} className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors">
          <X className="w-5 h-5" />
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-900/30 border border-red-700 rounded-lg text-red-300 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Company & Position */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Companie *</label>
            <div className="relative">
              <select
                value={formData.company_id}
                onChange={e => handleChange("company_id", e.target.value)}
                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none"
              >
                <option value="">Selectează compania</option>
                {companies.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
                <option value="__new__">+ Adaugă companie nouă...</option>
              </select>
            </div>
            {formData.company_id === "__new__" && (
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={newCompanyName}
                  onChange={e => setNewCompanyName(e.target.value)}
                  placeholder="Nume companie"
                  className="flex-1 px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button type="button" onClick={handleCreateCompany} className="px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium">
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Poziție *</label>
            <input
              type="text"
              value={formData.position_title}
              onChange={e => handleChange("position_title", e.target.value)}
              placeholder="ex: Senior Frontend Developer"
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
        </div>

        {/* Date & Stage */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Data aplicării *</label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="date"
                value={formData.applied_date}
                onChange={e => handleChange("applied_date", e.target.value)}
                className="w-full px-3 py-2 pl-10 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Stadiu *</label>
            <select
              value={formData.stage_id}
              onChange={e => handleChange("stage_id", e.target.value)}
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            >
              {stages.map(s => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Sursă</label>
            <select
              value={formData.source_id}
              onChange={e => handleChange("source_id", e.target.value)}
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Selectează sursa</option>
              {sources.map(s => (
                <option key={s.id} value={s.id}>{s.icon} {s.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Deadline */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Termen limită (deadline)</label>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="date"
              value={formData.deadline_date}
              onChange={e => handleChange("deadline_date", e.target.value)}
              className="w-full px-3 py-2 pl-10 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Job URL */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Link aplicație</label>
          <input
            type="url"
            value={formData.job_url}
            onChange={e => handleChange("job_url", e.target.value)}
            placeholder="https://jobs.company.com/apply/123"
            className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Contract Type & Work Mode */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Tip contract</label>
            <select
              value={formData.contract_type}
              onChange={e => handleChange("contract_type", e.target.value)}
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Selectează tipul</option>
              {CONTRACT_TYPES.map(c => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Mod de lucru</label>
            <select
              value={formData.work_mode}
              onChange={e => handleChange("work_mode", e.target.value)}
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Selectează modul</option>
              {WORK_MODES.map(w => (
                <option key={w.value} value={w.value}>{w.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Contact Info */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Persoană de contact</label>
            <input
              type="text"
              value={formData.contact_person}
              onChange={e => handleChange("contact_person", e.target.value)}
              placeholder="Nume complet"
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Email contact</label>
            <input
              type="email"
              value={formData.contact_email}
              onChange={e => handleChange("contact_email", e.target.value)}
              placeholder="contact@company.com"
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Telefon contact</label>
            <input
              type="tel"
              value={formData.contact_phone}
              onChange={e => handleChange("contact_phone", e.target.value)}
              placeholder="+40 7xx xxx xxx"
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Salary Expectations */}
        <fieldset className="border border-gray-700 rounded-lg p-4">
          <legend className="text-sm font-medium text-gray-300 px-2">Așteptări salariale (opțional)</legend>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Salariu minim așteptat</label>
              <input
                type="number"
                value={formData.salary_expectation_min}
                onChange={e => handleNumberChange("salary_expectation_min", e.target.value)}
                placeholder="0"
                min="0"
                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Salariu maxim așteptat</label>
              <input
                type="number"
                value={formData.salary_expectation_max}
                onChange={e => handleNumberChange("salary_expectation_max", e.target.value)}
                placeholder="0"
                min="0"
                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Monedă</label>
              <select
                value={formData.salary_currency}
                onChange={e => handleChange("salary_currency", e.target.value)}
                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {SALARY_CURRENCIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Perioadă</label>
              <select
                value={formData.salary_period}
                onChange={e => handleChange("salary_period", e.target.value)}
                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="hour">per oră</option>
                <option value="day">per zi</option>
                <option value="week">per săptămână</option>
                <option value="month">per lună</option>
              </select>
            </div>
          </div>
          {(salaryConversions.min || salaryConversions.max) && (
            <p className="text-xs text-gray-400 mt-3 leading-relaxed" data-testid="salary-conversions">
              {salaryConversions.min && (
                <span className="block">
                  Min: ≈ {salaryConversionsLine(salaryConversions.min, formData.salary_period, formData.salary_currency)}
                </span>
              )}
              {salaryConversions.max && (
                <span className="block">
                  Max: ≈ {salaryConversionsLine(salaryConversions.max, formData.salary_period, formData.salary_currency)}
                </span>
              )}
            </p>
          )}
        </fieldset>

        {/* Job Description */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Descriere job</label>
          <textarea
            value={formData.job_description}
            onChange={e => handleChange("job_description", e.target.value)}
            placeholder="Descriere sumară a poziției..."
            rows={3}
            className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
          />
        </div>

        {/* Notes */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Notițe</label>
          <textarea
            value={formData.notes}
            onChange={e => handleChange("notes", e.target.value)}
            placeholder="Notițe despre aplicație, interviev, feedback, etc."
            rows={4}
            className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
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
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-600/50 text-white rounded-lg font-medium transition-colors flex items-center gap-2"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === "create" ? "Creează aplicație" : "Salvează modificările"}
          </button>
        </div>
      </form>
    </div>
  );
}