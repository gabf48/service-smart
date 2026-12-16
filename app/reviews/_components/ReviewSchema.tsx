"use client";

import { PHONE_TEL, EMAIL, ADDRESS_LABEL } from "../../home/_components/home.constants";

interface ReviewSchemaProps {
  reviews: Array<{
    id: string;
    display_name: string;
    rating: number;
    comment: string;
    created_at: string;
    avatar_url?: string;
  }>;
  avgRating: number;
  reviewCount: number;
}

export function ReviewSchema({ reviews, avgRating, reviewCount }: ReviewSchemaProps) {
  const reviewSchema = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": "https://service-smart.ro/#localbusiness",
    name: "Service Smart",
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: avgRating.toFixed(1),
      reviewCount,
      bestRating: "5",
      worstRating: "1",
    },
    review: reviews.map((review) => ({
      "@type": "Review",
      author: {
        "@type": "Person",
        name: review.display_name,
      },
      datePublished: review.created_at,
      reviewBody: review.comment,
      reviewRating: {
        "@type": "Rating",
        ratingValue: review.rating,
        bestRating: "5",
        worstRating: "1",
      },
      publisher: {
        "@type": "LocalBusiness",
        name: "Service Smart",
      },
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewSchema) }}
    />
  );
}