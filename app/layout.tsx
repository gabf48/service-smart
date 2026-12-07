import "./globals.css";
import AppVersion from "@/components/AppVersion";
import { AuthProvider } from "@/app/context/AuthContext";
import type { Metadata } from "next";
import LayoutShell from "@/components/LayoutShell";
import Script from "next/script";
import { CookieConsentProvider } from "@/lib/cookie-consent";
import CookieBanner from "@/components/CookieBanner";
import CookieSettings from "@/components/CookieSettings";
import { AnalyticsScript } from "@/components/ConditionalScript";

export const metadata: Metadata = {
  title: {
    default: "Service Smart",
    template: "%s | Service Smart",
  },
  description: "Reparații laptop și PC în Cluj-Napoca. Rapid, corect și fără complicații.",
  icons: {
    icon: "/logo1.png",
  },
  metadataBase: new URL("https://service-smart.ro"),
  other: {
    profitshareid: "27b26e6a279d37946a63ab65de8bf485",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ro">
      <head>
        <AnalyticsScript>
          <Script
            src="https://www.googletagmanager.com/gtag/js?id=G-65W4QTQDY7"
            strategy="afterInteractive"
          />
          <Script id="google-analytics" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', 'G-65W4QTQDY7');
            `}
          </Script>
        </AnalyticsScript>
      </head>
      <body className="space-bg min-h-screen flex flex-col">
        <CookieConsentProvider>
          <AuthProvider>
            <LayoutShell>{children}</LayoutShell>
          </AuthProvider>
          <CookieBanner />
          <CookieSettings />
        </CookieConsentProvider>
      </body>
    </html>
  );
}