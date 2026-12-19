"use client";

import { useNav } from "@payloadcms/ui";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";

/** Payload's default groups are hidden by the storefront-themed flat sidebar.
 * Keep CRM staff tools together in one accessible, native disclosure instead
 * of three stray collection links. This is mounted inside the ADMIN nav only. */
export function NavCRM() {
  const { hydrated, navOpen, setNavOpen } = useNav();
  // The existing admin theme pins the left rail from 1025px, whereas Payload
  // marks it closed/inert until 1441px. Sync the Nav context with the visual
  // rail so ALL admin links (not just CRM) are clickable and keyboard-focusable.
  useEffect(() => {
    if (!hydrated) return;
    const query = window.matchMedia("(min-width: 1025px)");
    const sync = () => { if (query.matches && !navOpen) setNavOpen(true); };
    const timer = window.setTimeout(sync, 0); // after Payload's breakpoint effect
    query.addEventListener("change", sync);
    return () => { window.clearTimeout(timer); query.removeEventListener("change", sync); };
  }, [hydrated, navOpen, setNavOpen]);

  const pathname = usePathname();
  const search = useSearchParams();
  const inCRM = pathname === "/admin/crm" || pathname.startsWith("/admin/crm/") ||
    ["customers", "saved-carts", "crm-events"].some((collection) =>
      pathname === `/admin/collections/${collection}` || pathname.startsWith(`/admin/collections/${collection}/`));
  const segment = search.get("where[journeySegment][equals]");
  const links = [
    { label: "Overview", href: "/admin/crm", active: pathname === "/admin/crm" },
    { label: "Acquisition funnel", href: "/admin/collections/customers?where[journeySegment][equals]=acquisition",
      active: pathname === "/admin/collections/customers" && segment === "acquisition" },
    { label: "Retention funnel", href: "/admin/collections/customers?where[journeySegment][equals]=retention",
      active: pathname === "/admin/collections/customers" && segment === "retention" },
    { label: "All customers", href: "/admin/collections/customers",
      active: pathname === "/admin/collections/customers" && !segment },
    { label: "Saved bags", href: "/admin/collections/saved-carts", active: pathname === "/admin/collections/saved-carts" },
    { label: "Delivery queue", href: "/admin/collections/crm-events", active: pathname === "/admin/collections/crm-events" },
    { label: "Readiness & setup", href: "/admin/crm#crm-readiness", active: false },
    { label: "Queue recovery", href: "/admin/crm#crm-operations", active: false },
    { label: "Privacy procedure", href: "/admin/crm#crm-privacy", active: false },
  ];

  return (
    <details className="ghn-nav-crm" key={inCRM ? "crm" : "other"} open={inCRM || undefined}>
      <summary className="ghn-nav-crm__toggle" aria-label="CRM menu">
        <span className="nav__link-label">CRM</span>
        <span className="ghn-nav-crm__chevron" aria-hidden="true" />
      </summary>
      <div className="ghn-nav-crm__links">
        {links.map(({ label, href, active }) => (
          <Link key={label} href={href} className="ghn-nav-crm__link"
            aria-current={active ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </div>
    </details>
  );
}
