"use client";

import ProtectedRoute from "@/components/ProtectedRoute";
import TrelloRandomCard from "./_components/TrelloRandomCard";

export default function TrelloPage() {
  return (
    <ProtectedRoute role="admin" adminMenuKey="trello">
      <TrelloRandomCard />
    </ProtectedRoute>
  );
}
