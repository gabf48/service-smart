"use client";

import { useState } from "react";

export function useUserDistance() {
  const [distanceKm] = useState<number | null>(null);

  return { distanceKm };
}