import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reparații Laptop & PC Cluj-Napoca – Rapid & Garantat",
  description: "Reparații laptop și PC în Cluj-Napoca. Rapid, corect și fără complicații. Service autorizat, garanție pe piese și muncă. Programare online.",
  openGraph: {
    title: "Reparații Laptop & PC Cluj-Napoca – Rapid & Garantat",
    description: "Reparații laptop și PC în Cluj-Napoca. Rapid, corect și fără complicații. Service autorizat, garanție pe piese și muncă. Programare online.",
    images: ["/logo1.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Reparații Laptop & PC Cluj-Napoca – Rapid & Garantat",
    description: "Reparații laptop și PC în Cluj-Napoca. Rapid, corect și fără complicații. Service autorizat, garanție pe piese și muncă. Programare online.",
    images: ["/logo1.png"],
  },
};

export default function HomeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}