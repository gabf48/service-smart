import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Autentificare – Service Smart",
  description: "Autentificare în panoul de administrare Service Smart.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}