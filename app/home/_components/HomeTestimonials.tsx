import { createClient } from "@supabase/supabase-js";
import Link from "next/link";

interface Review {
  display_name?: string | null;
  rating?: number | null;
  comment?: string | null;
}

function Stars({ value }: { value: number }) {
  const full = Math.round(value);
  return (
    <span aria-label={`${value} din 5 stele`} className="text-yellow-400">
      {"★".repeat(Math.max(0, Math.min(5, full)))}
      <span className="text-white/30">{"★".repeat(Math.max(0, 5 - full))}</span>
    </span>
  );
}

async function fetchApprovedReviews(): Promise<Review[]> {
  try {
    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
    const { data, error } = await supabase
      .from("reviews")
      .select("display_name, rating, comment")
      .eq("is_approved", true)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error || !data) return [];
    return data.filter((r: Review) => r.comment && r.rating);
  } catch {
    return [];
  }
}

export async function HomeTestimonials() {
  const reviews = await fetchApprovedReviews();
  const featured = reviews.slice(0, 3);
  const average =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + (r.rating || 0), 0) / reviews.length
      : 0;

  const schema =
    reviews.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "LocalBusiness",
          name: "Service Smart",
          address: {
            "@type": "PostalAddress",
            streetAddress: "Str. Borhanciului 84A",
            addressLocality: "Cluj-Napoca",
            addressCountry: "RO",
          },
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: average.toFixed(1),
            reviewCount: reviews.length,
          },
          review: reviews.slice(0, 10).map((r) => ({
            "@type": "Review",
            author: { "@type": "Person", name: r.display_name || "Client" },
            reviewRating: { "@type": "Rating", ratingValue: r.rating || 0 },
            reviewBody: r.comment || "",
          })),
        }
      : null;

  return (
    <section className="px-4 py-20">
      <h2 className="mb-4 text-center text-3xl font-bold">Ce spun clienții</h2>
      <p className="mx-auto mb-12 max-w-2xl text-center text-white/70">
        Recenziile de mai jos sunt reale și aparțin clienților pe care i-am ajutat cu laptopuri,
        PC-uri și probleme de rețea în Cluj-Napoca și remote, în toată țara.
      </p>

      {featured.length > 0 ? (
        <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 md:grid-cols-3">
          {featured.map((r, i) => (
            <figure key={i} className="rounded-2xl bg-gray-800 p-6 shadow">
              <Stars value={r.rating || 0} />
              <blockquote className="mt-4 text-gray-200">„{r.comment}”</blockquote>
              <figcaption className="mt-4 font-semibold text-white">
                {r.display_name || "Client"}
              </figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <p className="mx-auto max-w-2xl text-center text-white/60">
          Clienții noștri ne-au lăsat recenzii pe pagina dedicată — te invităm să le citești înainte
          să decidem împreună cum rezolvăm problema ta.
        </p>
      )}

      <p className="mt-10 text-center">
        <Link href="/reviews" className="font-semibold text-blue-400 underline-offset-4 hover:underline">
          Vezi toate recenziile →
        </Link>
      </p>

      {schema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      )}
    </section>
  );
}
