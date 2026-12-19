"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * "Home" row at the head of the ordered backend sidebar. Payload's native
 * nav lists only collections and globals, so the custom dashboard needs a
 * dedicated link inside AdminNav.
 *
 * It carries the same classes as a Payload nav link, and sets aria-current the
 * way a Payload link does, so the active pill and its left tab apply unchanged.
 */
export function NavHome() {
  const pathname = usePathname();
  const active = pathname === "/admin" || pathname === "/admin/";

  return (
    <Link
      className="nav__link ghn-nav-home"
      href="/admin"
      aria-current={active ? "page" : undefined}
    >
      <span className="nav__link-label">Home</span>
    </Link>
  );
}
