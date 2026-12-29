"use client";

import { useEffect } from "react";
import { useAuth } from "@/app/context/AuthContext";
import { useRouter } from "next/navigation";

type AdminMenuKey = "service" | "cauta-componente" | "admin-users" | "applications" | "builds" | "reviews" | "contact-management" | "personal-finances" | "trello";

export default function ProtectedRoute({
  children,
  role,
  adminMenuKey,
}: {
  children: React.ReactNode;
  role?: "admin" | "user";
  adminMenuKey?: AdminMenuKey;
}) {
  const { user, role: userRole, adminMenuAccess, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    if (!user) {
      router.replace("/login");
      return;
    }

    if (role && userRole !== role) {
      router.replace("/");
      return;
    }

    if (adminMenuKey && userRole === "admin") {
      const hasAccess = adminMenuAccess[adminMenuKey] === true;
      if (!hasAccess) {
        router.replace("/service"); // Redirect to admin dashboard
        return;
      }
    }
  }, [user, userRole, adminMenuAccess, loading, router, role, adminMenuKey]);

  if (loading) return null;
  if (!user) return null;
  if (role && userRole !== role) return null;
  if (adminMenuKey && userRole === "admin" && adminMenuAccess[adminMenuKey] !== true) return null;

  return <>{children}</>;
}