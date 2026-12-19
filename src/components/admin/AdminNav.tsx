"use client";

import { Hamburger, Link, Logout, useAuth, useEntityVisibility, useNav, useTranslation } from "@payloadcms/ui";
import { usePathname } from "next/navigation";

import { NavBadges } from "./NavBadges";
import { NavCRM } from "./NavCRM";
import { NavHome } from "./NavHome";

type Entry = { label: string; slug: string; type: "collection" | "global" };

// Primary backend rows in DOM and keyboard order. Keep CRM a disclosure in
// this list and Blog immediately after it, never inside More tools.
const beforeCRM: Entry[] = [
  { label: "Products", slug: "products", type: "collection" },
  { label: "Orders", slug: "orders", type: "collection" },
  { label: "Discounts", slug: "discounts", type: "collection" },
  { label: "Collections", slug: "product-collections", type: "collection" },
  { label: "Occasions", slug: "occasions", type: "collection" },
  { label: "Media", slug: "media", type: "collection" },
  { label: "Payment Proofs", slug: "payment-proofs", type: "collection" },
];
const afterCRM: Entry[] = [
  { label: "Blog", slug: "blog-posts", type: "collection" },
  { label: "Redirection", slug: "redirects", type: "collection" },
  { label: "Announcements", slug: "announcements", type: "collection" },
  { label: "Code Snippets", slug: "code-snippets", type: "global" },
  { label: "Users", slug: "users", type: "collection" },
];
// These existing CMS screens remain reachable without interrupting the
// requested shop-operations hierarchy. The disclosure is closed by default.
const otherTools: Entry[] = [
  { label: "Testimonials", slug: "testimonials", type: "collection" },
  { label: "Store settings", slug: "store-settings", type: "global" },
  { label: "Collection page", slug: "collection-page", type: "global" },
  { label: "Occasions page", slug: "occasions-page", type: "global" },
];

const entryPath = ({ slug, type }: Entry) => `/admin/${type === "collection" ? "collections" : "globals"}/${slug}`;
const entryId = ({ slug, type }: Entry) => `nav-${type === "collection" ? "" : "global-"}${slug}`;
const inEntry = (pathname: string, entry: Entry) => {
  const href = entryPath(entry);
  return pathname === href || pathname.startsWith(`${href}/`);
};

function NavEntry({ entry, pathname }: { entry: Entry; pathname: string }) {
  const href = entryPath(entry);
  return (
    <Link
      className="nav__link"
      href={href}
      id={entryId(entry)}
      prefetch={false}
      aria-current={inEntry(pathname, entry) ? (pathname === href ? "page" : "location") : undefined}
    >
      <span className="nav__link-label">{entry.label}</span>
    </Link>
  );
}

/** Keep Payload's nav context, mobile drawer and logout, but render the rows in
 * one semantic DOM order (not CSS `order`, which would break keyboard order).
 * The same permissions and entity visibility checks used by Payload's native
 * groups determine which links can appear for each signed-in user. */
export function AdminNav() {
  const { permissions } = useAuth();
  const { isEntityVisible } = useEntityVisibility();
  const { hydrated, navOpen, navRef, setNavOpen, shouldAnimate } = useNav();
  const { t } = useTranslation();
  const pathname = usePathname();
  const canRead = (entry: Entry) => entry.type === "collection"
    ? Boolean(permissions?.collections?.[entry.slug]?.read && isEntityVisible({ collectionSlug: entry.slug }))
    : Boolean(permissions?.globals?.[entry.slug]?.read && isEntityVisible({ globalSlug: entry.slug }));
  const before = beforeCRM.filter(canRead);
  const after = afterCRM.filter(canRead);
  const more = otherTools.filter(canRead);
  const inMore = more.some((entry) => inEntry(pathname, entry));
  const crmVisible = ["customers", "saved-carts", "crm-events"].every((slug) =>
    canRead({ slug, label: "", type: "collection" }));

  return (
    <aside className={["nav", navOpen && "nav--nav-open", shouldAnimate && "nav--nav-animate", hydrated && "nav--nav-hydrated"].filter(Boolean).join(" ")}
      inert={navOpen ? undefined : true}>
      <div className="nav__scroll" ref={navRef}>
        <nav className="nav__wrap" aria-label="Admin navigation">
          <div className="ghn-nav-menu">
            <NavHome />
            {before.map((entry) => <NavEntry key={entry.slug} entry={entry} pathname={pathname} />)}
            {crmVisible && <NavCRM />}
            {after.map((entry) => <NavEntry key={entry.slug} entry={entry} pathname={pathname} />)}
            {more.length > 0 && (
              <details className="ghn-nav-more" key={inMore ? "active" : "other"} open={inMore || undefined}>
                <summary className="ghn-nav-more__toggle">
                  <span>More tools</span>
                  <span className="ghn-nav-more__chevron" aria-hidden="true" />
                </summary>
                <div className="ghn-nav-more__links">
                  {more.map((entry) => <NavEntry key={entry.slug} entry={entry} pathname={pathname} />)}
                </div>
              </details>
            )}
          </div>
          <NavBadges />
          <div className="nav__controls"><Logout /></div>
        </nav>
        <div className="nav__header"><div className="nav__header-content">
          <button
            aria-label={`${t("general:close")} ${t("general:menu")}`}
            className="nav__mobile-close"
            onClick={() => setNavOpen(false)}
            tabIndex={navOpen ? undefined : -1}
            type="button"
          >
            <Hamburger isActive />
          </button>
        </div></div>
      </div>
    </aside>
  );
}
