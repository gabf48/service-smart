"use client";

import Link from "next/link";
import { linkClass, isActivePath } from "./headerUtils";
import { useAuth } from "@/app/context/AuthContext";
import { LogoutButton } from "./LogoutButton";
import { LoginButton } from "./LoginButton";

export function DesktopNav({
  pathname,
}: {
  pathname: string | null;
}) {
  const { role, adminMenuAccess } = useAuth();
  const isAdmin = role === "admin";
  const canAccessService = isAdmin && adminMenuAccess.service === true;
  const canAccessCautaComponente = isAdmin && adminMenuAccess["cauta-componente"] === true;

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

      {canAccessService && (
        <Link
          href="/service"
          className={linkClass(isActivePath(pathname, "/service"))}
        >
          Service
        </Link>
      )}

      {canAccessCautaComponente && (
        <Link
          href="/cauta-componente"
          data-testid="cauta-componente-nav-link"
          className={linkClass(isActivePath(pathname, "/cauta-componente"))}
        >
          Caută componente
        </Link>
      )}

      <LogoutButton variant="desktop" />
      <LoginButton variant="desktop" />
    </nav>
  );
}