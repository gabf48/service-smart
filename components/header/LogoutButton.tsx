"use client";

import { useState } from "react";
import { useAuth } from "@/app/context/AuthContext";
import { mobileItemClass } from "./headerUtils";

/**
 * Buton de deconectare afișat doar când există un utilizator autentificat.
 * La click apelează AuthContext.logout(), care închide sesiunea Supabase
 * și redirecționează spre /home.
 */
export function LogoutButton({
  variant = "desktop",
}: {
  variant?: "desktop" | "mobile";
}) {
  const { user, loading, logout } = useAuth();
  const [pending, setPending] = useState(false);

  if (loading || !user) return null;

  const handleClick = async () => {
    if (pending) return;
    setPending(true);
    await logout();
  };

  if (variant === "mobile") {
    return (
      <button
        type="button"
        data-testid="logout-button-mobile"
        onClick={handleClick}
        disabled={pending}
        className={`${mobileItemClass(false)} disabled:opacity-60`}
      >
        {pending ? "Se deconectează…" : "Deconectare"}
      </button>
    );
  }

  return (
    <button
      type="button"
      data-testid="logout-button"
      onClick={handleClick}
      disabled={pending}
      className="relative rounded-full px-3 py-2 text-sm whitespace-nowrap text-white/80 transition-all duration-200 hover:bg-white/10 hover:text-white disabled:opacity-60"
    >
      {pending ? "Se deconectează…" : "Deconectare"}
    </button>
  );
}
