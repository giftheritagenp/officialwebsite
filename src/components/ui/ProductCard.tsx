"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";
import styles from "./ProductCard.module.css";
import type { Product } from "@/data/home";

type Props = {
  product: Product;
  className?: string;
  priority?: boolean;
  /**
   * "feature" — the tall two-up cards in New arrivals (fixed 976/640/460).
   * "grid"    — the 340px catalogue cards in Bestsellers (425px image).
   * Both heights come from the reference component map.
   */
  variant?: "feature" | "grid";
};

/**
 * Product card: 2:3 image with hover cross-fade to worn shot,
 * title / category / price row, sliding "Quick add" bar over the image bottom.
 */
export function ProductCard({ product, className, priority, variant = "grid" }: Props) {
  return (
    <article className={cn(styles.card, className)} data-variant={variant}>
      <a href="#" className={styles.media} aria-label={product.name}>
        <Image
          className={styles.img}
          src={product.img}
          alt={product.name}
          fill
          sizes="(max-width: 809px) 80vw, 33vw"
          priority={priority}
        />
        <Image
          className={cn(styles.img, styles.imgHover)}
          src={product.imgHover}
          alt=""
          aria-hidden="true"
          fill
          sizes="(max-width: 809px) 80vw, 33vw"
        />
        <span className={styles.bar} aria-hidden="true">
          <span className={styles.barLabel}>Quick add +</span>
        </span>
      </a>
      {product.featured && <span className={styles.badge}>Featured</span>}
      <div className={styles.info}>
        <a href="#" className={styles.name}>
          {product.name}
        </a>
        <span className={styles.infoMeta}>
          <span className={styles.meta}>{product.category}</span>
          <span className={styles.price}>{product.price}</span>
        </span>
      </div>
    </article>
  );
}
