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

const siteUrl = "https://service-smart.ro";
const siteName = "Service Smart";
const description = "Reparații laptop și PC în Cluj-Napoca. Rapid, corect și fără complicații. Service autorizat, garanție pe piese și muncă. Programare online.";
const ogImage = "/logo1.png";

export const metadata: Metadata = {
  title: {
    default: "Reparații Laptop & PC Cluj-Napoca – Rapid & Garantat | Service Smart",
    template: "%s | Service Smart",
  },
  description,
  keywords: [
    "reparații laptop Cluj",
    "service laptop Cluj-Napoca",
    "reparații PC Cluj",
    "service calculatores Cluj",
    "instalare Windows Cluj",
    "reparații hardware laptop",
    "service IT Cluj-Napoca",
  ],
  authors: [{ name: "Service Smart", url: siteUrl }],
  creator: "Service Smart",
  publisher: "Service Smart",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "ro_RO",
    url: siteUrl,
    siteName,
    title: "Reparații Laptop & PC Cluj-Napoca – Rapid & Garantat",
    description,
    images: [
      {
        url: ogImage,
        width: 1200,
        height: 630,
        alt: "Service Smart - Reparații Laptop & PC Cluj-Napoca",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: "@servicesmartro",
    creator: "@servicesmartro",
    title: "Reparații Laptop & PC Cluj-Napoca – Rapid & Garantat",
    description,
    images: [ogImage],
  },
  icons: {
    icon: "/logo1.png",
    shortcut: "/logo1.png",
    apple: "/logo1.png",
  },
  manifest: "/manifest.json",
  metadataBase: new URL(siteUrl),
  alternates: {
    canonical: siteUrl,
    languages: {
      "ro-RO": siteUrl,
      "x-default": siteUrl,
    },
  },
  other: {
    profitshareid: "27b26e6a279d37946a63ab65de8bf485",
  },
  verification: {
    google: "google-site-verification-code", // Replace with actual code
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