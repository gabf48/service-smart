"use client";

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    {
      "@type": "ListItem",
      position: 1,
      name: "Acasă",
      item: "https://service-smart.ro",
    },
    {
      "@type": "ListItem",
      position: 2,
      name: "Reparații Laptop & PC",
      item: "https://service-smart.ro/home",
    },
  ],
};

export function BreadcrumbSchema() {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
    />
  );
}