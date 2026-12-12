"use client";

import { supabase } from "@/lib/supabase";

export interface AdminMenuAccess {
  service?: boolean;
  "cauta-componente"?: boolean;
  "admin-users"?: boolean;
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
    .select("admin_menu_access")
    .eq("id", userId)
    .single();

  if (error || !data?.admin_menu_access) return {};
  return data.admin_menu_access as AdminMenuAccess;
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