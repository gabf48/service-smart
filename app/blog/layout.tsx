import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Blog – Service Smart Cluj-Napoca",
  description: "Articole, ghiduri și sfaturi despre reparații laptop & PC, mentenanță, optimizare și securitate IT. Service Smart Cluj-Napoca.",
  openGraph: {
    title: "Blog – Service Smart Cluj-Napoca",
    description: "Articole, ghiduri și sfaturi despre reparații laptop & PC, mentenanță, optimizare și securitate IT.",
    images: ["/logo1.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Blog – Service Smart Cluj-Napoca",
    description: "Articole, ghiduri și sfaturi despre reparații laptop & PC, mentenanță, optimizare și securitate IT.",
    images: ["/logo1.png"],
  },
};

export default function BlogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}