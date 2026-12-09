import { HomeFaq } from "./_components/HomeFaq";
import { HomeFinalCta } from "./_components/HomeFinalCta";
import { HomeHero } from "./_components/HomeHero";
import { HomeHowWeWork } from "./_components/HomeHowWeWork";
import { HomeLocation } from "./_components/HomeLocation";
import { HomeServices } from "./_components/HomeServices";
import { HomeTestimonials } from "./_components/HomeTestimonials";

// Testimonials (incl. Review schema) refresh hourly instead of at build time.
export const revalidate = 3600;

export default function HomePage() {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-black text-white">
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
