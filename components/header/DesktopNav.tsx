"use client";

import Link from "next/link";
import { useState } from "react";
import { linkClass, isActivePath } from "./headerUtils";
import { useAuth } from "@/app/context/AuthContext";
import { LogoutButton } from "./LogoutButton";
import { LoginButton } from "./LoginButton";

const adminLinks = [
  { href: "/service", label: "Service", testId: "admin-nav-service" },
  { href: "/cauta-componente", label: "Caută componente", testId: "cauta-componente-nav-link" },
  { href: "/admin/users", label: "Utilizatori", testId: "admin-nav-users" },
  { href: "/admin/settings", label: "Setări", testId: "admin-nav-settings" },
] as const;

export function DesktopNav({
  pathname,
}: {
  pathname: string | null;
}) {
  const { role } = useAuth();
  const isAdmin = role === "admin";
  const [adminOpen, setAdminOpen] = useState(false);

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

      {isAdmin && (
        <div className="relative" onMouseLeave={() => setAdminOpen(false)}>
          <button
            type="button"
            onClick={() => setAdminOpen((v) => !v)}
            onMouseEnter={() => setAdminOpen(true)}
            className={linkClass(isActivePath(pathname, "/service") || isActivePath(pathname, "/cauta-componente") || isActivePath(pathname, "/admin"))}
            aria-label="Meniu Admin"
            aria-expanded={adminOpen}
            aria-haspopup="true"
          >
            Admin
          </button>

          {adminOpen && (
            <div className="absolute left-0 top-full w-48 rounded-xl border border-white/10 bg-black/80 backdrop-blur-xl py-2 shadow-lg z-50" onMouseEnter={() => setAdminOpen(true)} onMouseLeave={() => setAdminOpen(false)}>
              {adminLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  data-testid={link.testId}
                  className={linkClass(isActivePath(pathname, link.href)) + " block px-4 py-2"}
                  onClick={() => setAdminOpen(false)}
                >
                  {link.label}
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