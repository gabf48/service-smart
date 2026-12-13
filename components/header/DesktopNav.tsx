"use client";

import { useState } from "react";
import Link from "next/link";
import { linkClass, isActivePath } from "./headerUtils";
import { useAuth } from "@/app/context/AuthContext";
import { LogoutButton } from "./LogoutButton";
import { LoginButton } from "./LoginButton";

type AdminMenuItem = {
  key: "service" | "cauta-componente" | "admin-users";
  label: string;
  href: string;
  icon: string;
};

const ADMIN_MENU_ITEMS: AdminMenuItem[] = [
  { key: "service", label: "Service", href: "/service", icon: "🔧" },
  { key: "cauta-componente", label: "Caută componente", href: "/cauta-componente", icon: "🔍" },
  { key: "admin-users", label: "User Management", href: "/admin/users", icon: "👥" },
];

export function DesktopNav({
  pathname,
}: {
  pathname: string | null;
}) {
  const { role, adminMenuAccess } = useAuth();
  const isAdmin = role === "admin";
  const [isAdminMenuOpen, setIsAdminMenuOpen] = useState(false);

  const visibleAdminItems = ADMIN_MENU_ITEMS.filter((item) =>
    isAdmin && adminMenuAccess[item.key] === true
  );

  return (
    <nav className="hidden items-center gap-2 lg:flex">
      <Link href="/home" className={linkClass(isActivePath(pathname, "/home"))}>
        Acasă
      </Link>

      <Link
        href="/servicii"
        className={linkClass(isActivePath(pathname, "/servicii"))}
      >
        Servicii
      </Link>

      <Link
        href="/contact"
        className={linkClass(isActivePath(pathname, "/contact"))}
      >
        Contact
      </Link>

      <Link
        href="/reviews"
        className={linkClass(isActivePath(pathname, "/reviews"))}
      >
        Recenzii
      </Link>

      {visibleAdminItems.length > 0 && (
        <div className="relative" onMouseEnter={() => setIsAdminMenuOpen(true)} onMouseLeave={() => setIsAdminMenuOpen(false)}>
          <button
            className={linkClass(false) + " flex items-center gap-1"}
            onClick={() => setIsAdminMenuOpen(!isAdminMenuOpen)}
            aria-haspopup="true"
            aria-expanded={isAdminMenuOpen}
          >
            Admin
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {isAdminMenuOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-xl border border-white/10 bg-black/90 backdrop-blur-xl shadow-lg py-2 z-50">
              {visibleAdminItems.map((item) => (
                <Link
                  key={item.key}
                  href={item.href}
                  className="flex items-center gap-2 px-4 py-2 text-white/80 hover:bg-white/10 hover:text-white"
                  onClick={() => setIsAdminMenuOpen(false)}
                >
                  <span>{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      <LogoutButton variant="desktop" />
      <LoginButton variant="desktop" />
    </nav>
  );
}