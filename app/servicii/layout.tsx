import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Servicii & Prețuri Reparații Laptop & PC – Service Smart Cluj-Napoca",
  description: "Servicii complete reparații laptop & PC: diagnostic, Windows, upgrade SSD/RAM, schimbare ecran, recuperare date, curățare, paste termoconductoare. Prețuri transparente de la 50 RON. Service Smart Cluj-Napoca.",
  openGraph: {
    title: "Servicii & Prețuri Reparații Laptop & PC – Service Smart Cluj-Napoca",
    description: "Servicii complete reparații laptop & PC: diagnostic, Windows, upgrade SSD/RAM, schimbare ecran, recuperare date. Prețuri transparente de la 50 RON.",
    images: ["/logo1.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Servicii & Prețuri Reparații Laptop & PC – Service Smart Cluj-Napoca",
    description: "Servicii complete reparații laptop & PC: diagnostic, Windows, upgrade SSD/RAM, schimbare ecran, recuperare date. Prețuri transparente de la 50 RON.",
    images: ["/logo1.png"],
  },
};

export default function ServiciiLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}