"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { ReviewRow, ReviewsTab, Notice } from "../_types/reviews";

export function useAdminReviewsRealtime({
  setReviews,
  setNotice,
  tab,
}: {
  setReviews: React.Dispatch<React.SetStateAction<ReviewRow[]>>;
  setNotice: React.Dispatch<React.SetStateAction<Notice>>;
  tab: ReviewsTab;
}) {
  const [newPendingCount, setNewPendingCount] = useState(0);
  const initialLoadDoneRef = useRef(false);

  useEffect(() => {
    if (tab === "pending") setNewPendingCount(0);
  }, [tab]);

  useEffect(() => {
    // Same flag as ReviewNotificationBell: NEXT_PUBLIC_DISABLE_REVIEW_NOTIFICATIONS=true
    // turns off review realtime entirely (staging) so no postgres_changes
    // subscription is opened. Saves Cached Egress on the Free Plan.
    if (process.env.NEXT_PUBLIC_DISABLE_REVIEW_NOTIFICATIONS === "true") return;

    const channel = supabase
      .channel("admin-reviews-realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "reviews",
        },
        async (payload) => {
          console.log("[Realtime payload]", payload);

          const { data, error } = await supabase
            .from("reviews")
            .select("*")
            .order("created_at", { ascending: false });

          if (error) {
            console.error("[Realtime fetch error]", error);
            return;
          }

          const nextReviews = (data ?? []) as ReviewRow[];

          if (initialLoadDoneRef.current) {
            if (payload.eventType === "INSERT") {
              setNewPendingCount((prev) => prev + 1);
            }
          } else {
            initialLoadDoneRef.current = true;
          }

          setReviews(nextReviews);
        }
      )
      .subscribe((status) => {
        console.log("[Realtime status]", status);

        if (status === "CHANNEL_ERROR") {
          setNotice({
            type: "error",
            text: "Realtime pentru review-uri nu s-a putut conecta.",
          });
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [setReviews, setNotice]);

  return { newPendingCount };
}