"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { supabase } from "@/lib/supabase";

interface ReviewNotification {
  id: string;
  review_id: string;
  created_at: string;
  read_at: string | null;
}

const NOTIFICATION_LIST_LIMIT = 20;
const REALTIME_FALLBACK_INTERVAL = 30_000;

// Set NEXT_PUBLIC_DISABLE_REVIEW_NOTIFICATIONS=true on environments where
// review notifications should be fully off (e.g. staging) — no bell, no
// realtime subscription, no polling fallback. Saves Cached Egress on the
// Free Plan, where every cache-hit counts against the quota.
const DISABLED = process.env.NEXT_PUBLIC_DISABLE_REVIEW_NOTIFICATIONS === "true";

export function ReviewNotificationBell() {
  const { user, role, adminMenuAccess } = useAuth();
  const userId = user?.id;
  const router = useRouter();
  const [notifications, setNotifications] = useState<ReviewNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [realtimeUnavailable, setRealtimeUnavailable] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const refreshTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const canManageReviews = role === "admin" && adminMenuAccess.reviews === true;

  const loadNotifications = useCallback(async () => {
    if (!userId) return null;

    const [listResult, countResult] = await Promise.all([
      supabase
        .from("admin_review_notifications")
        .select("id, review_id, created_at, read_at")
        .eq("recipient_id", userId)
        .is("read_at", null)
        .order("created_at", { ascending: false })
        .limit(NOTIFICATION_LIST_LIMIT),
      supabase
        .from("admin_review_notifications")
        .select("id", { count: "exact", head: true })
        .eq("recipient_id", userId)
        .is("read_at", null),
    ]);

    const error = listResult.error || countResult.error;
    if (error) throw new Error(error.message);

    return {
      notifications: listResult.data || [],
      unreadCount: countResult.count || 0,
    };
  }, [userId]);

  const applyNotifications = useCallback((result: Awaited<ReturnType<typeof loadNotifications>>) => {
    if (!result) return;
    setLoadError(null);
    setNotifications(result.notifications);
    setUnreadCount(result.unreadCount);
    setLoading(false);
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      applyNotifications(await loadNotifications());
    } catch (error) {
      console.error(
        "Failed to load review notifications:",
        error instanceof Error ? error.message : String(error)
      );
      setLoadError("Nu s-au putut încărca notificările.");
      setLoading(false);
    }
  }, [applyNotifications, loadNotifications]);

  const scheduleRefresh = useCallback(() => {
    if (refreshTimeoutRef.current) clearTimeout(refreshTimeoutRef.current);
    refreshTimeoutRef.current = setTimeout(() => {
      refreshTimeoutRef.current = null;
      void refreshNotifications();
    }, 100);
  }, [refreshNotifications]);

  useEffect(() => {
    if (!canManageReviews || !userId) return;

    let active = true;
    let fallbackInterval: ReturnType<typeof setInterval> | null = null;

    void loadNotifications()
      .then(result => {
        if (active) applyNotifications(result);
      })
      .catch(error => {
        if (!active) return;
        console.error(
          "Failed to load review notifications:",
          error instanceof Error ? error.message : String(error)
        );
        setLoadError("Nu s-au putut încărca notificările.");
        setLoading(false);
      });

    const channel = supabase
      .channel(`admin-review-notifications-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "admin_review_notifications",
          filter: `recipient_id=eq.${userId}`,
        },
        () => {
          if (active) scheduleRefresh();
        }
      )
      .subscribe((status, error) => {
        if (!active) return;

        if (status === "SUBSCRIBED") {
          setRealtimeUnavailable(false);
          if (fallbackInterval) {
            clearInterval(fallbackInterval);
            fallbackInterval = null;
          }
          return;
        }

        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setRealtimeUnavailable(true);
          console.warn(
            "Review notification realtime subscription failed; falling back to polling:",
            status,
            error ?? "No additional error details were returned."
          );
          if (!fallbackInterval) {
            void refreshNotifications();
            fallbackInterval = setInterval(() => {
              void refreshNotifications();
            }, REALTIME_FALLBACK_INTERVAL);
          }
        }
      });

    return () => {
      active = false;
      if (refreshTimeoutRef.current) clearTimeout(refreshTimeoutRef.current);
      if (fallbackInterval) clearInterval(fallbackInterval);
      supabase.removeChannel(channel);
    };
  }, [applyNotifications, canManageReviews, loadNotifications, refreshNotifications, scheduleRefresh, userId]);

  const markAllAsRead = async () => {
    if (!user?.id || unreadCount === 0 || markingAll) return;

    setMarkingAll(true);
    const { error } = await supabase
      .from("admin_review_notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("recipient_id", user.id)
      .is("read_at", null);

    if (error) {
      console.error("Failed to mark review notifications as read:", error);
      setLoadError("Nu s-au putut marca notificările ca citite.");
    } else {
      await refreshNotifications();
    }
    setMarkingAll(false);
  };

  const openNotification = async (notification: ReviewNotification) => {
    if (!user?.id || markingId) return;

    setMarkingId(notification.id);
    const { error } = await supabase
      .from("admin_review_notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", notification.id)
      .eq("recipient_id", user.id)
      .is("read_at", null);

    if (error) {
      console.error("Failed to mark review notification as read:", error);
      setLoadError("Nu s-a putut marca notificarea ca citită.");
      setMarkingId(null);
      return;
    }

    await refreshNotifications();
    setIsOpen(false);
    setMarkingId(null);
    router.push("/management-reviews");
  };

  if (!canManageReviews || DISABLED) return null;

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={unreadCount > 0 ? `Notificări, ${unreadCount} necitite` : "Notificări"}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(open => !open)}
        className="relative rounded-lg p-2 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
        data-testid="review-notification-bell"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-black"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="region"
          aria-label="Notificări de review"
          className="absolute right-0 top-full z-[60] mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-white/10 bg-gray-950 shadow-2xl"
          data-testid="review-notification-panel"
        >
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
            <div>
              <h2 className="font-semibold text-white">Notificări</h2>
              <p className="text-xs text-white/50">{unreadCount} necitite</p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllAsRead}
                disabled={markingAll}
                className="text-xs font-medium text-blue-300 hover:text-blue-200 disabled:opacity-50"
              >
                {markingAll ? "Se actualizează..." : "Marchează toate citite"}
              </button>
            )}
          </div>

          {loadError && (
            <p role="alert" className="border-b border-red-500/20 px-4 py-3 text-sm text-red-300">
              {loadError}
            </p>
          )}

          {realtimeUnavailable && (
            <p role="status" className="border-b border-amber-500/20 px-4 py-3 text-xs text-amber-200">
              Actualizarea instantanee nu este disponibilă; notificările se sincronizează automat la 30 de secunde.
            </p>
          )}

          <div className="max-h-80 overflow-y-auto">
            {loading ? (
              <p className="px-4 py-6 text-center text-sm text-white/50">Se încarcă notificările...</p>
            ) : notifications.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-white/50">Nu ai notificări necitite.</p>
            ) : (
              notifications.map(notification => (
                <button
                  key={notification.id}
                  type="button"
                  onClick={() => openNotification(notification)}
                  disabled={markingId !== null}
                  className="flex w-full items-start gap-3 border-b border-white/5 px-4 py-3 text-left transition-colors hover:bg-white/5 disabled:opacity-60"
                >
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-red-500" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-white">Review nou, în așteptarea aprobării</span>
                    <span className="mt-1 block text-xs text-white/50">
                      {new Date(notification.created_at).toLocaleString("ro-RO", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>
          {unreadCount > notifications.length && (
            <p className="border-t border-white/10 px-4 py-2 text-center text-xs text-white/50">
              Sunt afișate ultimele {notifications.length} notificări necitite.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
