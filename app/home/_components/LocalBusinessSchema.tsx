"use client";

import { PHONE_TEL, ADDRESS_LABEL, EMAIL } from "./home.constants";

const localBusinessSchema = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  name: "Service Smart",
  description: "Reparații laptop și PC în Cluj-Napoca. Rapid, corect și fără complicații.",
  url: "https://service-smart.ro",
  telephone: PHONE_TEL,
  email: EMAIL,
  address: {
    "@type": "PostalAddress",
    streetAddress: "Str. Borhanciului 84A",
    addressLocality: "Cluj-Napoca",
    addressRegion: "Cluj",
    postalCode: "400437",
    addressCountry: "RO",
  },
  geo: {
    "@type": "GeoCoordinates",
    latitude: 46.7712,
    longitude: 23.6236,
  },
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: "09:00",
      closes: "18:00",
    },
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: "Saturday",
      opens: "10:00",
      closes: "14:00",
    },
  ],
  priceRange: "$$",
  currenciesAccepted: "RON",
  paymentAccepted: "Cash, Credit Card, Bank Transfer",
  areaServed: {
    "@type": "City",
    name: "Cluj-Napoca",
  },
  hasMap: "https://maps.google.com/?q=Strada+Borhanciului+84A+Cluj-Napoca",
};

export function LocalBusinessSchema() {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessSchema) }}
    />
  );
}