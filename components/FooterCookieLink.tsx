"use client";

import { useCookieConsent } from "@/lib/cookie-consent";

export default function FooterCookieLink() {
  const { openSettings } = useCookieConsent();

  return (
    <button
      type="button"
      onClick={openSettings}
      className="text-white/70 hover:text-white transition-colors text-sm underline underline-offset-2"
    >
      Setări cookies
    </button>
  );
}