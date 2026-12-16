import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Prețuri Reparații Laptop & PC – Service Smart Cluj-Napoca",
  description: "Prețuri transparente pentru reparații laptop și PC în Cluj-Napoca. Diagnostic gratuit, estimare clară înainte de lucru. Fără costuri ascunse. Vezi lista prețurilor Service Smart.",
  openGraph: {
    title: "Prețuri Reparații Laptop & PC – Service Smart Cluj-Napoca",
    description: "Prețuri transparente pentru reparații laptop și PC în Cluj-Napoca. Diagnostic gratuit, estimare clară înainte de lucru. Fără costuri ascunse.",
    images: ["/logo1.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Prețuri Reparații Laptop & PC – Service Smart Cluj-Napoca",
    description: "Prețuri transparente pentru reparații laptop și PC în Cluj-Napoca. Diagnostic gratuit, estimare clară înainte de lucru. Fără costuri ascunse.",
    images: ["/logo1.png"],
  },
};

export default function PricingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}