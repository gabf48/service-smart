"use client";

import Link from "next/link";
import { useState } from "react";
import { mobileItemClass, isActivePath } from "./headerUtils";
import { useAuth } from "@/app/context/AuthContext";
import { LogoutButton } from "./LogoutButton";
import { LoginButton } from "./LoginButton";

const adminLinks = [
  { href: "/service", label: "Service", testId: "admin-nav-service-mobile" },
  { href: "/cauta-componente", label: "Caută componente", testId: "cauta-componente-nav-link-mobile" },
  { href: "/admin/users", label: "Utilizatori", testId: "admin-nav-users-mobile" },
  { href: "/admin/settings", label: "Setări", testId: "admin-nav-settings-mobile" },
] as const;

export function MobileNav({
  pathname,
  onClose,
}: {
  pathname: string | null;
  onClose: () => void;
}) {
  const { role } = useAuth();
  const isAdmin = role === "admin";
  const [adminOpen, setAdminOpen] = useState(false);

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

            {isAdmin && (
              <div>
                <button
                  type="button"
                  onClick={() => setAdminOpen((v) => !v)}
                  className={`${mobileItemClass(isActivePath(pathname, "/service") || isActivePath(pathname, "/cauta-componente") || isActivePath(pathname, "/admin"))} w-full text-left`}
                  aria-label="Meniu Admin"
                  aria-expanded={adminOpen}
                  aria-haspopup="true"
                >
                  Admin
                </button>

                {adminOpen && (
                  <div className="ml-4 mt-2 space-y-1 border-l border-white/10 pl-3">
                    {adminLinks.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        data-testid={link.testId}
                        className={`${mobileItemClass(isActivePath(pathname, link.href))} text-sm`}
                        onClick={onClose}
                      >
                        {link.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}

            <LogoutButton variant="mobile" />
            <LoginButton variant="mobile" />
          </div>
        </div>
      </div>
    </div>
  );
}