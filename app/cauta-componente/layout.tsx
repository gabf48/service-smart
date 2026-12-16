import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Caută Componente – Service Smart (Admin)",
  description: "Instrument intern pentru căutarea componentelor laptop în magazinele din România.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function CautaComponenteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}