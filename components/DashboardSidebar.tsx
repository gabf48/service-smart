"use client";

import Link from "next/link";
import { useAuth } from "@/app/context/useAuth";

export default function DashboardSidebar() {
  const { role, adminMenuAccess } = useAuth();

  return (
    <aside className="w-48 bg-gray-800 text-white min-h-screen p-4 flex flex-col gap-4">
      {role === "user" && (
        <>
          <Link href="/dashboard/user/history" className="hover:bg-gray-700 px-2 py-1 rounded">
            History
          </Link>
        </>
      )}

      {role === "admin" && (
        <>
          {adminMenuAccess.reviews === true && (
            <Link href="/management-reviews" className="hover:bg-gray-700 px-2 py-1 rounded">
              Reviews
            </Link>
          )}
        </>
      )}
    </aside>
  );
}
