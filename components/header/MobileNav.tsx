"use client";

import { useState } from "react";
import Link from "next/link";
import { mobileItemClass, isActivePath } from "./headerUtils";
import { useAuth } from "@/app/context/AuthContext";
import { LogoutButton } from "./LogoutButton";
import { UserChip } from "./UserChip";
import { LoginButton } from "./LoginButton";

type AdminMenuItem = {
  key: "service" | "cauta-componente" | "admin-users" | "applications" | "builds" | "reviews" | "contact-management" | "personal-finances" | "trello";
  label: string;
  href: string;
  icon: string;
  adminOnly?: boolean;
};

const ADMIN_MENU_ITEMS: AdminMenuItem[] = [
  { key: "service", label: "Service", href: "/service", icon: "🔧" },
  { key: "cauta-componente", label: "Caută componente", href: "/cauta-componente", icon: "🔍" },
  { key: "admin-users", label: "User Management", href: "/admin/users", icon: "👥" },
  { key: "applications", label: "Aplicații Job", href: "/applications", icon: "💼" },
  { key: "builds", label: "Build-uri", href: "/builds", icon: "📦" },
  { key: "reviews", label: "Management Review-uri", href: "/management-reviews", icon: "⭐", adminOnly: true },
  { key: "contact-management", label: "Solicitări de contact", href: "/contact-management", icon: "📩", adminOnly: true },
  { key: "personal-finances", label: "Finanțe personale", href: "/financiar", icon: "💰", adminOnly: true },
  { key: "trello", label: "Bilet Trello aleatoriu", href: "/trello", icon: "🃏", adminOnly: true },
];

export function MobileNav({
  pathname,
  onClose,
}: {
  pathname: string | null;
  onClose: () => void;
}) {
  const { adminMenuAccess, role } = useAuth();
  const [isAdminMenuOpen, setIsAdminMenuOpen] = useState(false);

  // Shown to anyone granted access from User Management: admins (which get
  // all keys by default via getAdminMenuAccess) and regular users alike.
  const visibleAdminItems = ADMIN_MENU_ITEMS.filter(
    (item) => adminMenuAccess[item.key] === true && (!item.adminOnly || role === "admin")
  );

  return (
    <div data-testid="mobile-nav" className="border-t border-white/10 bg-black/75 backdrop-blur-xl lg:hidden">
      <div className="mx-auto max-w-6xl px-4 py-4">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
          <div className="grid grid-cols-1 gap-2">
            <Link
              href="/home"
              className={mobileItemClass(isActivePath(pathname, "/home"))}
              onClick={onClose}
            >
              Acasă
            </Link>

            <Link
              href="/servicii"
              className={mobileItemClass(isActivePath(pathname, "/servicii"))}
              onClick={onClose}
            >
              Servicii
            </Link>

            <Link
              href="/contact"
              className={mobileItemClass(isActivePath(pathname, "/contact"))}
              onClick={onClose}
            >
              Contact
            </Link>

            <Link
              href="/reviews"
              className={mobileItemClass(isActivePath(pathname, "/reviews"))}
              onClick={onClose}
            >
              Reviews
            </Link>

            {visibleAdminItems.length > 0 && (
              <div className="border-t border-white/10 pt-2 mt-2">
                <button
                  className={mobileItemClass(false) + " flex items-center justify-between w-full"}
                  onClick={() => setIsAdminMenuOpen(!isAdminMenuOpen)}
                  aria-haspopup="true"
                  aria-expanded={isAdminMenuOpen}
                >
                  <span className="flex items-center gap-2">
                    <span>👨‍💼</span>
                    <span>Admin</span>
                  </span>
                  <svg
                    className={`w-4 h-4 transition-transform ${isAdminMenuOpen ? "rotate-180" : ""}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {isAdminMenuOpen && (
                  <div className="ml-6 mt-2 space-y-1 border-l border-white/10 pl-3">
                    {visibleAdminItems.map((item) => (
                      <Link
                        key={item.key}
                        href={item.href}
                        className="flex items-center gap-2 px-2 py-1.5 text-white/70 hover:text-white text-sm"
                        onClick={onClose}
                      >
                        <span>{item.icon}</span>
                        <span>{item.label}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}

            <UserChip variant="mobile" />
            <LogoutButton variant="mobile" />
            <LoginButton variant="mobile" />
          </div>
        </div>
      </div>
    </div>
  );
}