"use client";

import Link from "next/link";
import { useAuth } from "@/app/context/AuthContext";
import { mobileItemClass } from "./headerUtils";

/**
 * Buton/link de autentificare afișat doar când NU există un utilizator autentificat.
 * La click navighează spre /auth/login.
 */
export function LoginButton({
  variant = "desktop",
}: {
  variant?: "desktop" | "mobile";
}) {
  const { user, loading } = useAuth();

  if (loading || user) return null;

  if (variant === "mobile") {
    return (
      <Link
        href="/login"
        data-testid="login-button-mobile"
        className={`${mobileItemClass(false)}`}
      >
        Autentificare
      </Link>
    );
  }

  return (
    <Link
      href="/login"
      data-testid="login-button"
      className="relative rounded-full px-3 py-2 text-sm whitespace-nowrap text-white/80 transition-all duration-200 hover:bg-white/10 hover:text-white"
    >
      Autentificare
    </Link>
  );
}