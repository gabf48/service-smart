"use client";

import ProtectedRoute from "@/components/ProtectedRoute";
import { useRequireAal2 } from "@/app/mfa/_hooks/useRequireAal2";
import { PersonalFinanceManager } from "./_components/PersonalFinanceManager";

export default function PersonalFinancePage() {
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
      <PersonalFinanceManager />
    </ProtectedRoute>
  );
}
