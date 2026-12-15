"use client";

import { useState } from "react";

interface FormData {
  name: string;
  email: string;
  phone: string;
  countryCode: string;
  subject: string;
  message: string;
}

interface FormErrors {
  name?: string;
  email?: string;
  phone?: string;
  subject?: string;
  message?: string;
}

// Common country codes with flags
const COUNTRIES = [
  { code: "RO", dialCode: "+40", name: "România" },
  { code: "US", dialCode: "+1", name: "SUA" },
  { code: "GB", dialCode: "+44", name: "Regatul Unit" },
  { code: "DE", dialCode: "+49", name: "Germania" },
  { code: "FR", dialCode: "+33", name: "Franța" },
  { code: "IT", dialCode: "+39", name: "Italia" },
  { code: "ES", dialCode: "+34", name: "Spania" },
  { code: "NL", dialCode: "+31", name: "Olanda" },
  { code: "BE", dialCode: "+32", name: "Belgia" },
  { code: "AT", dialCode: "+43", name: "Austria" },
  { code: "CH", dialCode: "+41", name: "Elveția" },
  { code: "HU", dialCode: "+36", name: "Ungaria" },
  { code: "MD", dialCode: "+373", name: "Moldova" },
  { code: "RS", dialCode: "+381", name: "Serbia" },
  { code: "BG", dialCode: "+359", name: "Bulgaria" },
  { code: "GR", dialCode: "+30", name: "Grecia" },
  { code: "TR", dialCode: "+90", name: "Turcia" },
  { code: "PL", dialCode: "+48", name: "Polonia" },
  { code: "CZ", dialCode: "+420", name: "Cehia" },
  { code: "SK", dialCode: "+421", name: "Slovacia" },
];

function getFlagEmoji(countryCode: string): string {
  return countryCode
    .toUpperCase()
    .replace(/./g, (char) => String.fromCodePoint(127397 + char.charCodeAt(0)));
}

export function ContactForm() {
  const [formData, setFormData] = useState<FormData>({
    name: "",
    email: "",
    phone: "",
    countryCode: "+40",
    subject: "",
    message: "",
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const validate = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = "Numele este obligatoriu";
    }

    if (!formData.email.trim()) {
      newErrors.email = "Emailul este obligatoriu";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = "Email invalid";
    }

    if (formData.phone.trim() && !/^\+?[\d\s-]{7,}$/.test(formData.phone)) {
      newErrors.phone = "Număr de telefon invalid";
    }

    if (!formData.subject.trim()) {
      newErrors.subject = "Subiectul este obligatoriu";
    }

    if (!formData.message.trim()) {
      newErrors.message = "Mesajul este obligatoriu";
    } else if (formData.message.trim().length < 10) {
      newErrors.message = "Mesajul trebuie să aibă minim 10 caractere";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!validate()) return;

    setStatus("submitting");

    // Combine country code and phone for submission
    const fullPhone = formData.phone.trim() ? `${formData.countryCode} ${formData.phone.trim()}` : "";

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...formData, phone: fullPhone }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Eroare la trimitere");
      }

      setStatus("success");
      setFormData({ name: "", email: "", phone: "", countryCode: "+40", subject: "", message: "" });
    } catch (err) {
      setStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "Eroare necunoscută");
    }
  };

  const handleChange = (field: keyof FormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field as keyof FormErrors]) {
      setErrors((prev) => ({ ...prev, [field as keyof FormErrors]: undefined }));
    }
  };

  return (
    <div className="mt-10 rounded-2xl border border-white/10 bg-black/45 p-6 shadow-xl backdrop-blur-md">
      <h2 className="mb-6 text-2xl font-bold text-center">Trimite un mesaj</h2>

      {status === "success" && (
        <div className="mb-6 rounded-xl bg-green-600/20 p-4 text-green-400 text-center">
          ✅ Mesajul a fost trimis cu succes! Te vom răspunde pe email.
        </div>
      )}

      {status === "error" && (
        <div className="mb-6 rounded-xl bg-red-600/20 p-4 text-red-400 text-center">
          ❌ {errorMessage || "A apărut o eroare. Încearcă din nou."}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="name" className="block mb-1 text-sm text-white/70">
            Nume *
          </label>
          <input
            id="name"
            type="text"
            value={formData.name}
            onChange={(e) => handleChange("name", e.target.value)}
            className={`w-full rounded-xl border px-4 py-3 text-white placeholder:text-white/40 focus:border-white/25 focus:outline-none ${
              errors.name ? "border-red-500" : "border-white/10 bg-white/5"
            }`}
            placeholder="Numele tău"
            disabled={status === "submitting"}
            aria-invalid={!!errors.name}
          />
          {errors.name && <p className="mt-1 text-sm text-red-400">{errors.name}</p>}
        </div>

        <div>
          <label htmlFor="email" className="block mb-1 text-sm text-white/70">
            Email *
          </label>
          <input
            id="email"
            type="email"
            value={formData.email}
            onChange={(e) => handleChange("email", e.target.value)}
            className={`w-full rounded-xl border px-4 py-3 text-white placeholder:text-white/40 focus:border-white/25 focus:outline-none ${
              errors.email ? "border-red-500" : "border-white/10 bg-white/5"
            }`}
            placeholder="email@exemplu.ro"
            disabled={status === "submitting"}
            aria-invalid={!!errors.email}
          />
          {errors.email && <p className="mt-1 text-sm text-red-400">{errors.email}</p>}
        </div>

        <div>
          <label htmlFor="phone" className="block mb-1 text-sm text-white/70">
            Telefon (opțional)
          </label>
          <div className="flex gap-2">
            <select
              id="countryCode"
              value={formData.countryCode}
              onChange={(e) => handleChange("countryCode", e.target.value)}
              className="w-24 rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-white focus:border-white/25 focus:outline-none"
              disabled={status === "submitting"}
              aria-label="Cod țară"
            >
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.dialCode}>
                  {getFlagEmoji(c.code)} {c.dialCode}
                </option>
              ))}
            </select>
            <input
              id="phone"
              type="tel"
              value={formData.phone}
              onChange={(e) => handleChange("phone", e.target.value)}
              className={`flex-1 rounded-xl border px-4 py-3 text-white placeholder:text-white/40 focus:border-white/25 focus:outline-none ${
                errors.phone ? "border-red-500" : "border-white/10 bg-white/5"
              }`}
              placeholder="Numărul tău"
              disabled={status === "submitting"}
              aria-invalid={!!errors.phone}
            />
          </div>
          {errors.phone && <p className="mt-1 text-sm text-red-400">{errors.phone}</p>}
        </div>

        <div>
          <label htmlFor="subject" className="block mb-1 text-sm text-white/70">
            Subiect *
          </label>
          <select
            id="subject"
            value={formData.subject}
            onChange={(e) => handleChange("subject", e.target.value)}
            className={`w-full rounded-xl border px-4 py-3 text-white focus:border-white/25 focus:outline-none ${
              errors.subject ? "border-red-500" : "border-white/10 bg-white/5"
            }`}
            disabled={status === "submitting"}
            aria-invalid={!!errors.subject}
          >
            <option value="">Alege un subiect</option>
            <option value="reparatie">🔧 Reparație laptop/PC</option>
            <option value="upgrade">⬆️ Upgrade (RAM, SSD, etc.)</option>
            <option value="curatenie">🧹 Curățare + pastă termică</option>
            <option value="diagnostic">🔍 Diagnostic</option>
            <option value="b2b">🤝 Colaborare B2B</option>
            <option value="altele">📋 Altele</option>
          </select>
          {errors.subject && <p className="mt-1 text-sm text-red-400">{errors.subject}</p>}
        </div>

        <div>
          <label htmlFor="message" className="block mb-1 text-sm text-white/70">
            Mesaj *
          </label>
          <textarea
            id="message"
            value={formData.message}
            onChange={(e) => handleChange("message", e.target.value)}
            rows={5}
            className={`w-full rounded-xl border px-4 py-3 text-white placeholder:text-white/40 focus:border-white/25 focus:outline-none resize-none ${
              errors.message ? "border-red-500" : "border-white/10 bg-white/5"
            }`}
            placeholder="Descrie problema sau întrebarea ta..."
            disabled={status === "submitting"}
            aria-invalid={!!errors.message}
          />
          {errors.message && <p className="mt-1 text-sm text-red-400">{errors.message}</p>}
        </div>

        <button
          type="submit"
          disabled={status === "submitting"}
          className="w-full rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white disabled:opacity-60 disabled:cursor-not-allowed hover:bg-blue-700 transition-colors"
        >
          {status === "submitting" ? "Se trimite..." : "Trimite mesaj"}
        </button>
      </form>
    </div>
  );
}