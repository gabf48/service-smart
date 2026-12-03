"use client";

import { useCookieConsent, COOKIE_CATEGORIES, CookieCategory } from "@/lib/cookie-consent";
import { useState } from "react";

export default function CookieBanner() {
  const { showBanner, acceptAll, rejectAll, openSettings, hideBanner } = useCookieConsent();
  const [expanded, setExpanded] = useState(false);

  if (!showBanner) return null;

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-50 animate-slide-up"
      role="dialog"
      aria-labelledby="cookie-banner-title"
      aria-describedby="cookie-banner-desc"
    >
      <div className="mx-auto max-w-6xl px-4">
        <div className="bg-white/95 backdrop-blur-sm border border-white/20 rounded-t-2xl shadow-2xl overflow-hidden">
          {/* Compact view */}
          <div className="p-4 md:p-5">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex-1 min-w-0">
                <h3 id="cookie-banner-title" className="text-lg font-semibold text-gray-900">
                  Consimțământ Cookies
                </h3>
                <p id="cookie-banner-desc" className="mt-1 text-sm text-gray-600">
                  Folosim cookies pentru a îmbunătăți experiența, analiza traficul și personaliza conținutul.
                  {" "}
                  <button
                    type="button"
                    onClick={() => setExpanded(true)}
                    className="text-blue-600 hover:text-blue-700 underline font-medium"
                  >
                    Personalizează
                  </button>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={rejectAll}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Respinge tot
                </button>
                <button
                  type="button"
                  onClick={acceptAll}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Acceptă tot
                </button>
              </div>
            </div>
          </div>

          {/* Expanded categories */}
          {expanded && (
            <div className="border-t border-gray-100 bg-gray-50 p-4 md:p-5 animate-fade-in">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-medium text-gray-900">Gestionează preferințele</h4>
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  className="text-gray-400 hover:text-gray-600"
                  aria-label="Închide detalii"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <div className="space-y-3 max-h-60 overflow-y-auto">
                {COOKIE_CATEGORIES.map((cat) => (
                  <div
                    key={cat.id}
                    className={`flex items-start gap-3 p-3 rounded-lg ${
                      cat.required ? "bg-blue-50 border border-blue-100" : "bg-white border border-gray-100"
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-gray-900">{cat.label}</span>
                        {cat.required && (
                          <span className="px-2 py-0.5 text-xs font-medium text-blue-700 bg-blue-100 rounded-full">
                            Obligatoriu
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-gray-600">{cat.description}</p>
                      <p className="mt-1 text-xs text-gray-500 font-mono">
                        Cookies: {cat.cookies.join(", ")}
                      </p>
                    </div>
                    {!cat.required && (
                      <CookieCategoryToggle category={cat.id as Exclude<CookieCategory, "necessary">} />
                    )}
                  </div>
                ))}
              </div>
              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => { hideBanner(); setExpanded(false); }}
                  className="px-4 py-2 text-sm font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
                >
                  Salvează și închide
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <style jsx>{`
        @keyframes slide-up {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .animate-slide-up { animation: slide-up 0.3s ease-out; }
        .animate-fade-in { animation: fade-in 0.2s ease-out; }
      `}</style>
    </div>
  );
}

function CookieCategoryToggle({ category }: { category: Exclude<CookieCategory, "necessary"> }) {
  const { consent, updateConsent } = useCookieConsent();
  const enabled = consent[category];

  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      aria-label={`${enabled ? "Dezactivează" : "Activează"} ${category}`}
      onClick={() => updateConsent(category, !enabled)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
        enabled ? "bg-blue-600" : "bg-gray-200"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
          enabled ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </button>
  );
}