import Link from "next/link";

import styles from "@/app/(site)/inner.module.css";
import type { GroupKind, ProductGroup } from "@/lib/grouped-catalogue";
import { CatalogueGrid } from "./CatalogueGrid";

/** A directory of real CMS collections/occasions, not another flat Shop grid.
 * The same ProductCard still handles the image, price, links and quick add. */
export function GroupedCatalogue({
  kind,
  groups,
  selected,
}: {
  kind: GroupKind;
  groups: ProductGroup[];
  selected?: ProductGroup;
}) {
  const route = kind === "collection" ? "/collection" : "/occasions";
  const label = kind === "collection" ? "collections" : "occasions";
  const param = kind === "collection" ? "category" : "occasion";
  const visible = selected ? [selected] : groups;

  return (
    <>
      <div className={styles.filterBar}>
        <nav className={styles.chips} aria-label={`Browse ${label}`}>
          <Link
            href={route}
            prefetch
            className={`${styles.chip} ${selected ? "" : styles.chipOn}`}
            aria-current={selected ? undefined : "page"}
          >
            All {label}
          </Link>
          {groups.map((group) => {
            const active = selected?.id === group.id;
            return (
              <Link
                key={group.id}
                href={`${route}?${param}=${encodeURIComponent(group.slug)}`}
                prefetch
                className={`${styles.chip} ${active ? styles.chipOn : ""}`}
                aria-current={active ? "page" : undefined}
              >
                {group.title}
              </Link>
            );
          })}
        </nav>
        <span className={styles.count}>Free delivery over Rs 5,000</span>
      </div>

      {visible.length === 0 ? (
        <div className={styles.groupEmpty}>
          <p>No {label} have been added yet.</p>
          <Link href="/shop">Browse all products in Shop →</Link>
        </div>
      ) : (
        <div className={styles.groupList}>
          {visible.map((group, index) => (
            <section
              key={group.id}
              id={`${kind}-${group.id}`}
              className={styles.groupSection}
              aria-labelledby={`${kind}-${group.id}-title`}
            >
              <div className={styles.groupHead}>
                <p className={styles.label}>( {kind} )</p>
                <div className={styles.groupHeadingRow}>
                  <h2 id={`${kind}-${group.id}-title`} className={styles.groupTitle}>
                    {group.title}
                  </h2>
                  <span className={styles.count}>
                    {group.products.length} {group.products.length === 1 ? "piece" : "pieces"}
                  </span>
                </div>
                {group.description && <p className={styles.groupDescription}>{group.description}</p>}
              </div>
              {group.products.length > 0 ? (
                <CatalogueGrid products={group.products} priorityCount={index === 0 ? 2 : 0} />
              ) : (
                <p className={styles.groupEmpty}>No products in this {kind} yet.</p>
              )}
            </section>
          ))}
        </div>
      )}
    </>
  );
}
