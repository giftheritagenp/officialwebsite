"use client";

import { useEffect } from "react";

/**
 * Count badges for the sidebar, in the shape the reference design uses: a small
 * circle at the far right of the row.
 *
 * Payload's nav renders labels only and offers no per-link slot, so this
 * component (mounted through admin.components.afterNavLinks) fetches the two
 * counts worth surfacing and appends a badge element to the rendered link. A
 * zero count removes the badge, so a quiet dashboard stays quiet.
 */

const BADGES = [
  // orders the shop owner still has to accept
  { id: "nav-orders", url: "/api/orders?limit=0&where[status][equals]=pending" },
  // products a customer can see but cannot buy
  { id: "nav-products", url: "/api/products?limit=0&where[pricing.stock][less_than_equal]=0" },
];

function placeBadge(id: string, count: number) {
  const link = document.getElementById(id);
  if (!link) return;

  let badge = link.querySelector<HTMLElement>("[data-ghn-badge]");
  if (!count) {
    badge?.remove();
    return;
  }
  if (!badge) {
    badge = document.createElement("span");
    badge.dataset.ghnBadge = "true";
    badge.className = "nav__link-badge";
    link.append(badge);
  }
  badge.textContent = count > 99 ? "99+" : String(count);
  badge.setAttribute("aria-label", `${count} needing attention`);
}

export function NavBadges() {
  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      await Promise.all(
        BADGES.map(async ({ id, url }) => {
          try {
            const res = await fetch(url, { credentials: "include" });
            if (!res.ok) return;
            const data = (await res.json()) as { totalDocs?: number };
            if (!cancelled && typeof data.totalDocs === "number") placeBadge(id, data.totalDocs);
          } catch {
            /* a badge is decoration: a failed count leaves the row plain */
          }
        }),
      );
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
