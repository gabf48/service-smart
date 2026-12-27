"use client";

import ProtectedRoute from "@/components/ProtectedRoute";
import { useRequireAal2 } from "@/app/mfa/_hooks/useRequireAal2";
import { FinanceStats } from "../_components/FinanceStats";

export default function FinanceStatsPage() {
  const { checking } = useRequireAal2();

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center text-white">
        Se verifică accesul...
      </div>
    );
  }

  return (
    <ProtectedRoute role="admin" adminMenuKey="personal-finances">
      <FinanceStats />
    </ProtectedRoute>
  );
}