"use client";

import { useAuth } from "@/app/context/AuthContext";
import Link from "next/link";

type AuthUser = {
  email?: string;
  user_metadata?: { full_name?: string; name?: string };
};

function initialsFrom(user?: AuthUser): string {
  const meta = user?.user_metadata ?? {};
  const name = meta.full_name || meta.name || "";
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  const email = String(user?.email ?? "?");
  return email.slice(0, 2).toUpperCase();
}

function displayName(user?: AuthUser): string {
  const meta = user?.user_metadata ?? {};
  return meta.full_name || meta.name || String(user?.email ?? "").split("@")[0];
}

/**
 * Chip cu avatar (inițiale) al utilizatorului logat.
 * La hover afișează numele, emailul și rolul.
 */
export function UserChip({ variant = "desktop" }: { variant?: "desktop" | "mobile" }) {
  const { user, role } = useAuth();

  if (!user) return null;

  const initials = initialsFrom(user);
  const name = displayName(user);
  const isAdmin = role === "admin";

  if (variant === "mobile") {
    return (
      <Link
        href="/settings/security"
        aria-label="Deschide profilul meu"
        className="flex items-center gap-3 rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10 transition hover:bg-white/10"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-purple-600 text-xs font-bold text-white shadow-md">
          {initials}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-white" title={user.email}>
            {name}
          </p>
          <p className="truncate text-xs text-white/50">
            {user.email}
            {isAdmin && (
              <span className="ml-1.5 rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] font-medium text-purple-300">
                admin
              </span>
            )}
          </p>
        </div>
      </Link>
    );
  }

  return (
    <Link
      href="/settings/security"
      aria-label="Deschide profilul meu"
      className="group relative block rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      <span
        data-testid="user-chip"
        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-purple-600 text-xs font-bold text-white shadow-md ring-2 ring-white/10 transition-all duration-200 hover:ring-white/30"
      >
        {initials}
      </span>

      {/* Tooltip */}
      <div className="pointer-events-none absolute right-0 top-full z-50 pt-2 opacity-0 transition-opacity duration-150 group-hover:opacity-100">
        <div className="w-56 rounded-xl border border-white/10 bg-black/90 px-4 py-3 shadow-xl backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-purple-600 text-xs font-bold text-white">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{name}</p>
              <p className="truncate text-xs text-white/50">{user.email}</p>
            </div>
          </div>
          <div className="mt-2 border-t border-white/10 pt-2">
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                isAdmin
                  ? "bg-purple-500/20 text-purple-300"
                  : "bg-blue-500/20 text-blue-300"
              }`}
            >
              {isAdmin ? "admin" : "user"}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}