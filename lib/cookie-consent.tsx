"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";

export type CookieCategory = "necessary" | "preferences" | "analytics" | "marketing";

export interface CookieCategoryConfig {
  id: CookieCategory;
  label: string;
  description: string;
  required: boolean;
  cookies: string[];
}

export const COOKIE_CATEGORIES: CookieCategoryConfig[] = [
  {
    id: "necessary",
    label: "Neesentiale",
    description: "Necesare pentru funcționarea site-ului (sesiune, securitate, preferințe de consimțământ). Nu pot fi dezactivate.",
    required: true,
    cookies: ["session", "csrf", "cookie-consent"],
  },
  {
    id: "preferences",
    label: "Preferințe & Funcționale",
    description: "Memorează setările dumneavoastră (limbă, temă, regiune) și activează funcționalități avansate (chat, formulare).",
    required: false,
    cookies: ["locale", "theme", "chat-widget"],
  },
  {
    id: "analytics",
    label: "Analitică & Statistici",
    description: "Ne ajută să înțelegem cum interacționați cu site-ul (Google Analytics, heatmaps). Datele sunt anonimizate.",
    required: false,
    cookies: ["_ga", "_gid", "_gat", "hotjar"],
  },
  {
    id: "marketing",
    label: "Marketing & Reclamă",
    description: "Personalizează reclamele și măsoară eficiența campanielor (Facebook Pixel, Google Ads, retargeting).",
    required: false,
    cookies: ["_fbp", "_gcl_au", "ads/ga-audiences"],
  },
];

export interface ConsentState {
  necessary: boolean;
  preferences: boolean;
  analytics: boolean;
  marketing: boolean;
  timestamp: number;
  version: string;
}

const DEFAULT_CONSENT: ConsentState = {
  necessary: true,
  preferences: false,
  analytics: false,
  marketing: false,
  timestamp: 0,
  version: "1.0",
};

const CONSENT_KEY = "cookie-consent";
const CONSENT_VERSION = "1.0";

function getInitialConsent(): ConsentState {
  if (typeof window === "undefined") return DEFAULT_CONSENT;
  try {
    const stored = localStorage.getItem(CONSENT_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed.version === CONSENT_VERSION) return parsed;
    }
  } catch {}
  return DEFAULT_CONSENT;
}

function hasConsent(category: CookieCategory, consent: ConsentState): boolean {
  if (category === "necessary") return true;
  return consent[category] === true;
}

interface CookieConsentContextType {
  consent: ConsentState;
  hasConsent: (category: CookieCategory) => boolean;
  acceptAll: () => void;
  rejectAll: () => void;
  updateConsent: (category: CookieCategory, value: boolean) => void;
  openSettings: () => void;
  closeSettings: () => void;
  isSettingsOpen: boolean;
  showBanner: boolean;
  hideBanner: () => void;
}

const CookieConsentContext = createContext<CookieConsentContextType | null>(null);

export function CookieConsentProvider({ children }: { children: ReactNode }) {
  const [consent, setConsent] = useState<ConsentState>(DEFAULT_CONSENT);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [showBanner, setShowBanner] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const initial = getInitialConsent();
    setConsent(initial);
    setShowBanner(initial.timestamp === 0);
  }, []);

  const saveConsent = (newConsent: ConsentState) => {
    setConsent(newConsent);
    if (typeof window !== "undefined") {
      localStorage.setItem(CONSENT_KEY, JSON.stringify(newConsent));
      window.dispatchEvent(new CustomEvent("cookie-consent-change", { detail: newConsent }));
    }
  };

  const acceptAll = () => {
    saveConsent({
      ...DEFAULT_CONSENT,
      preferences: true,
      analytics: true,
      marketing: true,
      timestamp: Date.now(),
      version: CONSENT_VERSION,
    });
    setShowBanner(false);
    setIsSettingsOpen(false);
  };

  const rejectAll = () => {
    saveConsent({
      ...DEFAULT_CONSENT,
      timestamp: Date.now(),
      version: CONSENT_VERSION,
    });
    setShowBanner(false);
    setIsSettingsOpen(false);
  };

  const updateConsent = (category: CookieCategory, value: boolean) => {
    if (category === "necessary") return;
    saveConsent({
      ...consent,
      [category]: value,
      timestamp: Date.now(),
    });
  };

  const openSettings = () => setIsSettingsOpen(true);
  const closeSettings = () => setIsSettingsOpen(false);
  const hideBanner = () => setShowBanner(false);

  if (!mounted) {
    return <>{children}</>;
  }

  return (
    <CookieConsentContext.Provider
      value={{
        consent,
        hasConsent: (cat) => hasConsent(cat, consent),
        acceptAll,
        rejectAll,
        updateConsent,
        openSettings,
        closeSettings,
        isSettingsOpen,
        showBanner,
        hideBanner,
      }}
    >
      {children}
    </CookieConsentContext.Provider>
  );
}

export function useCookieConsent() {
  const context = useContext(CookieConsentContext);
  if (!context) {
    // SSR fallback - return safe defaults
    return {
      consent: DEFAULT_CONSENT,
      hasConsent: (cat: CookieCategory) => hasConsent(cat, DEFAULT_CONSENT),
      acceptAll: () => {},
      rejectAll: () => {},
      updateConsent: () => {},
      openSettings: () => {},
      closeSettings: () => {},
      isSettingsOpen: false,
      showBanner: false,
      hideBanner: () => {},
    };
  }
  return context;
}

export function useCategoryConsent(category: CookieCategory) {
  const { hasConsent } = useCookieConsent();
  return hasConsent(category);
}