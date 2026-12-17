"use client";

import { supabase } from "@/lib/supabase";

export interface AdminMenuAccess {
  service?: boolean;
  "cauta-componente"?: boolean;
  "admin-users"?: boolean;
  applications?: boolean;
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

  // If user is admin and admin_menu_access is not set (null/empty), grant all permissions for backwards compatibility
  if (data.role === "admin" && (!data.admin_menu_access || Object.keys(data.admin_menu_access).length === 0)) {
    return {
      service: true,
      "cauta-componente": true,
      "admin-users": true,
      applications: true,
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
    const validKeys: (keyof AdminMenuAccess)[] = ["service", "cauta-componente", "admin-users", "applications"];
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
  await supabase.auth.signOut();
}