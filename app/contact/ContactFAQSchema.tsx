"use client";

const contactFaqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "Cât durează, în general, o reparație?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Depinde de problemă: instalările de sistem și configurările de rețea se rezolvă de regulă în aceeași zi, iar o defecțiune hardware poate presupune comanda unei piese. Durata estimată o afli după diagnostic.",
      },
    },
    {
      "@type": "Question",
      name: "Poți rezolva problema și remote, fără să vin cu laptopul?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Da, multe probleme se rezolvă remote: viruși, erori de sistem, drivere sau setări de rețea. Ne conectăm securizat, rezolvăm problema împreună și îți explic pe parcurs ce se întâmplă pe calculator.",
      },
    },
    {
      "@type": "Question",
      name: "Ce se întâmplă dacă dispozitivul nu mai poate fi reparat?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Îți explic clar ce s-a stricat, de ce nu se justifică reparația și ce alternative ai, inclusiv recuperarea datelor. Decizia îți aparține, iar nicio lucrare nu începe fără acordul tău.",
      },
    },
    {
      "@type": "Question",
      name: "Cât costă diagnosticul și o reparație obișnuită?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Costul depinde de complexitatea problemei și îl afli înainte de orice lucrare, după evaluarea inițială. Nu există costuri surpriză: dacă apare ceva neprevăzut în timpul reparației, te sun înainte să continui.",
      },
    },
    {
      "@type": "Question",
      name: "Repari și PC-uri desktop, nu doar laptopuri?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Da, mă ocup și de desktopuri: mentenanță, upgrade de memorie sau stocare, înlocuirea componentelor defecte și depanare completă. Spune-mi modelul și simptomele, iar eu îți spun pașii următori.",
      },
    },
    {
      "@type": "Question",
      name: "Cum predau și preiau dispozitivul în Cluj-Napoca?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Poți aduce dispozitivul personal, iar preluarea și predarea le stabilim împreună la programare, telefonic sau pe WhatsApp. Pentru urgențe, menționează asta de la început și încercăm să prioritizăm cazul.",
      },
    },
  ],
};

export function ContactFAQSchema() {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(contactFaqSchema) }}
    />
  );
}