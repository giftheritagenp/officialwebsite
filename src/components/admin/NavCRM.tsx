"use client";

import { useNav } from "@payloadcms/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** CRM is intentionally just the local buyer directory. */
export function NavCRM() {
  const { hydrated, navOpen, setNavOpen } = useNav();
  useEffect(() => {
    if (!hydrated) return;
    const query = window.matchMedia("(min-width: 1025px)");
    const sync = () => { if (query.matches && !navOpen) setNavOpen(true); };
    const timer = window.setTimeout(sync, 0);
    query.addEventListener("change", sync);
    return () => { window.clearTimeout(timer); query.removeEventListener("change", sync); };
  }, [hydrated, navOpen, setNavOpen]);

  const pathname = usePathname();
  const active = pathname.startsWith("/admin/collections/customers");
  return (
    <details className="ghn-nav-crm" data-active={active ? "true" : undefined} open={active || undefined}>
      <summary className="ghn-nav-crm__toggle" aria-label="CRM menu">
        <span className="nav__link-label">CRM</span>
        <span className="ghn-nav-crm__chevron" aria-hidden="true" />
      </summary>
      <div className="ghn-nav-crm__links">
        <Link href="/admin/collections/customers" className="ghn-nav-crm__link" aria-current={active ? "page" : undefined}>
          Customers List
        </Link>
      </div>
    </details>
  );
}
