"use client";

import { useCookieConsent, COOKIE_CATEGORIES, CookieCategory } from "@/lib/cookie-consent";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export default function CookieSettings() {
  const { isSettingsOpen, closeSettings, consent, updateConsent, acceptAll, rejectAll } = useCookieConsent();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isSettingsOpen) {
      previousActiveElement.current = document.activeElement as HTMLElement;
      dialog.showModal();
      dialog.querySelector("button")?.focus();
    } else {
      dialog.close();
      previousActiveElement.current?.focus();
    }

    return () => dialog.close();
  }, [isSettingsOpen]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") closeSettings();
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === dialogRef.current) closeSettings();
  };

  const content = (
    <dialog
      ref={dialogRef}
      className="cookie-settings-dialog"
      onKeyDown={handleKeyDown}
      onClick={handleBackdropClick}
      aria-modal="true"
      aria-labelledby="cookie-settings-title"
    >
      <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full mx-4 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-100 sticky top-0 bg-white/95 backdrop-blur-sm rounded-t-2xl z-10">
          <h2 id="cookie-settings-title" className="text-lg font-semibold text-gray-900">
            Setări Cookies
          </h2>
          <button
            type="button"
            onClick={closeSettings}
            className="p-1 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors"
            aria-label="Închide setări"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <p className="text-sm text-gray-600">
            Alege ce categorii de cookies accepti. Poți schimba preferințele oricând din acest meniu.
          </p>

          <div className="space-y-3" role="group" aria-labelledby="cookie-settings-title">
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
                {cat.required ? (
                  <div className="flex items-center">
                    <span className="text-green-600" aria-hidden="true">
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </span>
                    <span className="ml-2 text-xs text-green-700 font-medium">Activ</span>
                  </div>
                ) : (
                  <CookieSettingsToggle category={cat.id} checked={consent[cat.id]} onChange={(v) => updateConsent(cat.id, v)} />
                )}
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row gap-3 justify-end">
            <button
              type="button"
              onClick={rejectAll}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
            >
              Respinge opționale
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

        {/* Footer note */}
        <div className="p-5 border-t border-gray-100 bg-gray-50 rounded-b-2xl">
          <p className="text-xs text-gray-500 text-center">
            Ultima actualizare: {new Date(consent.timestamp).toLocaleDateString("ro-RO")}
            {consent.timestamp === 0 && " (nu a fost setat)"}
          </p>
        </div>
      </div>

      <style jsx>{`
        .cookie-settings-dialog {
          border: none;
          padding: 0;
          background: transparent;
          max-width: 100%;
        }
        .cookie-settings-dialog::backdrop {
          background: rgba(0, 0, 0, 0.5);
          backdrop-filter: blur(2px);
          animation: fade-in 0.2s ease-out;
        }
        @keyframes fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
      `}</style>
    </dialog>
  );

  if (!mounted) return null;
  return createPortal(content, document.body);
}

function CookieSettingsToggle({
  category,
  checked,
  onChange,
}: {
  category: CookieCategory;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={`${checked ? "Dezactivează" : "Activează"} ${category}`}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
        checked ? "bg-blue-600" : "bg-gray-200"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </button>
  );
}