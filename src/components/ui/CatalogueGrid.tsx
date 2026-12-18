import { ProductCard } from "@/components/ui/ProductCard";
import type { Product } from "@/data/home";
import styles from "@/app/(site)/inner.module.css";

/** The same product listing and purchase cards on every catalogue route. */
export function CatalogueGrid({ products }: { products: readonly Product[] }) {
  return (
    <div className={styles.grid}>
      {products.map((product, index) => (
        <ProductCard key={product.slug} product={product} priority={index < 4} variant="grid" framed />
      ))}
    </div>
  );
}
