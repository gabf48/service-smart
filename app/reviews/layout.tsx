import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Recenzii Clienți – Service Smart Cluj-Napoca",
  description: "Citește recenziile clienților noștri. Service Smart Cluj-Napoca - reparații laptop & PC rapid, corect și fără complicații. Vezi nota medie și opiniile reale.",
  openGraph: {
    title: "Recenzii Clienți – Service Smart Cluj-Napoca",
    description: "Citește recenziile clienților noștri. Service Smart Cluj-Napoca - reparații laptop & PC rapid, corect și fără complicații.",
    images: ["/logo1.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Recenzii Clienți – Service Smart Cluj-Napoca",
    description: "Citește recenziile clienților noștri. Service Smart Cluj-Napoca - reparații laptop & PC rapid, corect și fără complicații.",
    images: ["/logo1.png"],
  },
};

export default function ReviewsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}