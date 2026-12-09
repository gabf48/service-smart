import { FAQ_ITEMS } from "./home.constants";

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ_ITEMS.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: {
      "@type": "Answer",
      text: item.answer,
    },
  })),
};

export function HomeFaq() {
  return (
    <section className="bg-gray-900 px-4 py-20">
      <h2 className="mb-4 text-center text-3xl font-bold">Întrebări frecvente</h2>
      <p className="mx-auto mb-12 max-w-2xl text-center text-white/70">
        Răspunsuri rapide la întrebările primite cel mai des de la clienți. Dacă nu găsești aici
        răspunsul pentru problema ta, sună-ne și îți explicăm concret, fără termeni tehnici inutili.
      </p>

      <div className="mx-auto max-w-3xl space-y-4">
        {FAQ_ITEMS.map((item) => (
          <details
            key={item.question}
            className="rounded-2xl border border-gray-700 bg-gray-800 p-5"
          >
            <summary className="cursor-pointer font-semibold text-white">
              {item.question}
            </summary>
            <p className="mt-3 text-gray-300">{item.answer}</p>
          </details>
        ))}
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
    </section>
  );
}
