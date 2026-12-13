import { HomeFaq } from "./_components/HomeFaq";
import { HomeFinalCta } from "./_components/HomeFinalCta";
import { HomeHero } from "./_components/HomeHero";
import { HomeHowWeWork } from "./_components/HomeHowWeWork";
import { HomeLocation } from "./_components/HomeLocation";
import { HomeServices } from "./_components/HomeServices";
import { HomeTestimonials } from "./_components/HomeTestimonials";
import { LocalBusinessSchema } from "./_components/LocalBusinessSchema";
import type { Metadata } from "next";

// Testimonials (incl. Review schema) refresh hourly instead of at build time.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Reparații Laptop & PC Cluj-Napoca – Rapid & Garantat",
  description: "Reparații laptop și PC în Cluj-Napoca. Rapid, corect și fără complicații. Service autorizat, garanție pe piese și muncă. Programare online.",
};

export default function HomePage() {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-black text-white">
      <LocalBusinessSchema />
      <HomeHero />
      <HomeServices />
      <HomeHowWeWork />
      <HomeLocation />
      <HomeTestimonials />
      <HomeFaq />
      <HomeFinalCta />
    </div>
  );
}
