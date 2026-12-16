"use client";

import { SERVICES, PHONE_TEL, EMAIL, ADDRESS_LABEL } from "./home.constants";

const serviceSchema = {
  "@context": "https://schema.org",
  "@type": "Service",
  serviceType: "Computer Repair Service",
  name: "Reparații Laptop & PC",
  provider: {
    "@type": "LocalBusiness",
    "@id": "https://service-smart.ro/#localbusiness",
    name: "Service Smart",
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
  },
  areaServed: {
    "@type": "City",
    name: "Cluj-Napoca",
  },
  availableChannel: {
    "@type": "ServiceChannel",
    serviceUrl: "https://service-smart.ro/home",
    servicePhone: PHONE_TEL,
    availableLanguage: "Romanian",
    hoursAvailable: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: "09:00",
      closes: "18:00",
    },
  },
  offers: SERVICES.map((service) => ({
    "@type": "Offer",
    name: service.title,
    description: service.desc,
    availability: "https://schema.org/InStock",
    priceCurrency: "RON",
    seller: {
      "@type": "LocalBusiness",
      "@id": "https://service-smart.ro/#localbusiness",
    },
  })),
};

export function ServiceSchema() {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceSchema) }}
    />
  );
}