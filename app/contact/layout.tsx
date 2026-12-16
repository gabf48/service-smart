import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact – Service Smart Cluj-Napoca",
  description: "Contactează Service Smart pentru reparații laptop & PC în Cluj-Napoca. Sună la +40 757 180 250 sau scrie pe WhatsApp. Răspundem rapid. Program: Luni-Vineri 9-18, Sâmbătă 10-14.",
  openGraph: {
    title: "Contact – Service Smart Cluj-Napoca",
    description: "Contactează Service Smart pentru reparații laptop & PC în Cluj-Napoca. Sună la +40 757 180 250 sau scrie pe WhatsApp.",
    images: ["/logo1.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Contact – Service Smart Cluj-Napoca",
    description: "Contactează Service Smart pentru reparații laptop & PC în Cluj-Napoca. Sună la +40 757 180 250 sau scrie pe WhatsApp.",
    images: ["/logo1.png"],
  },
};

export default function ContactLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}