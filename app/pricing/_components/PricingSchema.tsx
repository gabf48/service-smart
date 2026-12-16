"use client";

import { SERVICES, PHONE_TEL, EMAIL } from "../../home/_components/home.constants";

const pricingSchema = {
  "@context": "https://schema.org",
  "@type": "PriceSpecification",
  name: "Prețuri Reparații Laptop & PC",
  description: "Prețuri orientative pentru servicii de reparații laptop și PC la Service Smart Cluj-Napoca. Prețul final se confirmă după diagnostic.",
  priceCurrency: "RON",
  minPrice: "50",
  maxPrice: "500",
  valueAddedTaxIncluded: true,
  eligibleRegion: {
    "@type": "Country",
    name: "Romania",
  },
  eligibleTransactionVolume: {
    "@type": "PriceSpecification",
    priceCurrency: "RON",
    minPrice: "50",
    maxPrice: "500",
  },
  serviceType: "Computer Repair",
  provider: {
    "@type": "LocalBusiness",
    "@id": "https://service-smart.ro/#localbusiness",
    name: "Service Smart",
    telephone: PHONE_TEL,
    email: EMAIL,
  },
  offers: SERVICES.map((service, index) => ({
    "@type": "Offer",
    name: service.title,
    description: service.desc,
    priceCurrency: "RON",
    price: "50", // Starting price - actual price after diagnostic
    availability: "https://schema.org/InStock",
    seller: {
      "@type": "LocalBusiness",
      "@id": "https://service-smart.ro/#localbusiness",
    },
  })),
};

export function PricingSchema() {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(pricingSchema) }}
    />
  );
}