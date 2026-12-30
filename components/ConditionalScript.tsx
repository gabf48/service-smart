"use client";

import { useEffect, useState } from "react";
import { useCategoryConsent } from "@/lib/cookie-consent";

interface ConditionalScriptProps {
  category: "analytics" | "marketing" | "preferences";
  children: React.ReactNode;
  fallback?: React.ReactNode;
  strategy?: "beforeInteractive" | "afterInteractive" | "lazyOnload";
}

export default function ConditionalScript({
  category,
  children,
  fallback = null,
}: ConditionalScriptProps) {
  const hasConsent = useCategoryConsent(category);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydration gate: only sets state after mount
    setMounted(true);
  }, []);

  if (!mounted) return <>{fallback}</>;

  if (!hasConsent) return <>{fallback}</>;

  return <>{children}</>;
}

export function AnalyticsScript({ children }: { children: React.ReactNode }) {
  return <ConditionalScript category="analytics">{children}</ConditionalScript>;
}

export function MarketingScript({ children }: { children: React.ReactNode }) {
  return <ConditionalScript category="marketing">{children}</ConditionalScript>;
}

export function PreferencesScript({ children }: { children: React.ReactNode }) {
  return <ConditionalScript category="preferences">{children}</ConditionalScript>;
}