import { ProductCard } from "@/components/ui/ProductCard";
import type { Product } from "@/data/home";
import styles from "@/app/(site)/inner.module.css";

/** The same product listing and purchase cards on every catalogue route. */
export function CatalogueGrid({
  products,
  // Only the first row is above the fold on a phone; preloading more competes
  // with the largest-contentful paint.
  priorityCount = 2,
}: {
  products: readonly Product[];
  priorityCount?: number;
}) {
  return (
    <div className={styles.grid}>
      {products.map((product, index) => (
        <ProductCard key={product.slug} product={product} priority={index < priorityCount} variant="grid" framed />
      ))}
    </div>
  );
}
