"use client";

import { supabase } from "@/lib/supabase";

export interface AdminMenuAccess {
  service?: boolean;
  "cauta-componente"?: boolean;
  "admin-users"?: boolean;
  applications?: boolean;
  builds?: boolean;
  reviews?: boolean;
  "contact-management"?: boolean;
  "personal-finances"?: boolean;
  "trello"?: boolean;
}

export async function getUserRole(userId: string): Promise<"admin" | "user"> {
  const { data, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .single();

  if (error || !data?.role) return "user";
  return data.role === "admin" ? "admin" : "user";
}

export async function getAdminMenuAccess(userId: string): Promise<AdminMenuAccess> {
  const { data, error } = await supabase
    .from("profiles")
    .select("role, admin_menu_access")
    .eq("id", userId)
    .single();

  if (error || !data) return {};

  // Keep legacy admin access, but leave personal finances opt-in because it contains private data.
  if (data.role === "admin" && (!data.admin_menu_access || Object.keys(data.admin_menu_access).length === 0)) {
    return {
      service: true,
      "cauta-componente": true,
      "admin-users": true,
      applications: true,
      builds: true,
      reviews: true,
      "contact-management": true,
      "trello": true,
    };
  }

  const access = data.admin_menu_access;

  // Handle both array format (legacy) and object format
  if (Array.isArray(access)) {
    const obj: AdminMenuAccess = {};
    for (const key of access) {
      obj[key as keyof AdminMenuAccess] = true;
    }
    return obj;
  }

  // Handle mixed object format (e.g., {0: "service", 1: "cauta-componente", 2: "admin-users", service: true, ...})
  // Extract only valid keys, ignore numeric indices
  if (access && typeof access === "object") {
    const validKeys: (keyof AdminMenuAccess)[] = [
      "service",
      "cauta-componente",
      "admin-users",
      "applications",
      "builds",
      "reviews",
      "contact-management",
      "personal-finances",
      "trello",
    ];
    const obj: AdminMenuAccess = {};
    for (const key of validKeys) {
      if (access[key] === true) {
        obj[key] = true;
      }
    }
    return obj;
  }

  return {};
}

export async function getSessionUser() {
  const { data } = await supabase.auth.getSession();
  return data.session?.user ?? null;
}

export function onAuthChange(callback: (user: any) => void) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session?.user ?? null);
  });

  return () => data.subscription.unsubscribe();
}

export async function signOut() {
  // Scope "local" clears only THIS device's session.
  // The default ("global") revokes every refresh token of the account
  // server-side, logging the user out on all devices at once — and it also
  // kills the shared E2E storageState sessions (tests/e2e/.auth/*.json).
  //
  // The server route clears the HttpOnly cookie chunk that the browser JS
  // cannot delete; without it the middleware would refresh the session back.
  try {
    await fetch("/api/auth/signout", { method: "POST" });
  } finally {
    await supabase.auth.signOut({ scope: "local" });
  }
}