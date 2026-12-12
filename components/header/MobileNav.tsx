"use client";

import Link from "next/link";
import { mobileItemClass, isActivePath } from "./headerUtils";
import { useAuth } from "@/app/context/AuthContext";
import { LogoutButton } from "./LogoutButton";
import { LoginButton } from "./LoginButton";

export function MobileNav({
  pathname,
  onClose,
}: {
  pathname: string | null;
  onClose: () => void;
}) {
  const { role, adminMenuAccess } = useAuth();
  const isAdmin = role === "admin";
  const canAccessService = isAdmin && adminMenuAccess.service === true;
  const canAccessCautaComponente = isAdmin && adminMenuAccess["cauta-componente"] === true;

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

            {canAccessService && (
              <Link
                href="/service"
                className={mobileItemClass(isActivePath(pathname, "/service"))}
                onClick={onClose}
              >
                Service
              </Link>
            )}

            {canAccessCautaComponente && (
              <Link
                href="/cauta-componente"
                data-testid="cauta-componente-nav-link-mobile"
                className={mobileItemClass(isActivePath(pathname, "/cauta-componente"))}
                onClick={onClose}
              >
                Caută componente
              </Link>
            )}

            <LogoutButton variant="mobile" />
            <LoginButton variant="mobile" />
          </div>
        </div>
      </div>
    </div>
  );
}