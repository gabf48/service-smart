"use client";

import Link from "next/link";
import { linkClass, isActivePath } from "./headerUtils";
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

export function DesktopNav({
  pathname,
}: {
  pathname: string | null;
}) {
  const { adminMenuAccess, role } = useAuth();

  // Shown to anyone granted access from User Management: admins (which get
  // all keys by default via getAdminMenuAccess) and regular users alike.
  const visibleAdminItems = ADMIN_MENU_ITEMS.filter(
    (item) => adminMenuAccess[item.key] === true && (!item.adminOnly || role === "admin")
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
        <div className="relative admin-dropdown">
          <button className={linkClass(false) + " flex items-center gap-1"} aria-haspopup="true">
            Admin
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          <div className="absolute left-0 top-full w-64 rounded-xl border border-white/10 bg-black/90 backdrop-blur-xl shadow-lg py-1 z-50">
            {visibleAdminItems.map((item) => (
              <Link
                key={item.key}
                href={item.href}
                data-testid={`${item.key}-nav-link`}
                className="flex items-center gap-2 px-4 py-2 text-white/80 hover:bg-white/10 hover:text-white"
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <style jsx>{`
        .admin-dropdown > div:last-child {
          display: none;
        }
        .admin-dropdown:hover > div:last-child {
          display: block;
        }
      `}</style>

      <div className="flex items-center gap-2">
        <UserChip variant="desktop" />
        <LogoutButton variant="desktop" />
      </div>
      <LoginButton variant="desktop" />
    </nav>
  );
}