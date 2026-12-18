"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";
import styles from "./ProductCard.module.css";
import type { Product } from "@/data/home";
import { MotionLink } from "@/lib/motionLink";
import { useCart } from "@/lib/cart";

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
  /** Frames the card in a 1px ink rule on a white mat (homepage Bestsellers). */
  framed?: boolean;
};

/**
 * Product card: 2:3 image with hover cross-fade to worn shot,
 * title / category / price row, sliding "Quick add" bar over the image bottom.
 */
export function ProductCard({ product, className, priority, variant = "grid", framed }: Props) {
  const { add } = useCart();
  const href = `/shop/${product.slug}`;
  const size = product.category === "Apparel" ? "M" : "One size";

  return (
    <article
      className={cn(styles.card, className)}
      data-variant={variant}
      data-featured={product.featured ? "true" : undefined}
      data-framed={framed ? "true" : undefined}
    >
      {/* the quick-add button cannot live inside the card link, so both sit in
          a positioned wrapper that clips the slide */}
      <div className={styles.mediaWrap}>
        <MotionLink href={href} className={styles.media} aria-label={product.name}>
          <Image
            className={styles.img}
            src={product.img}
            alt={product.conceptImage ? `Illustrative concept for ${product.name}` : product.name}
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
        </MotionLink>
        {product.conceptImage && (
          <span className={styles.conceptBadge}>Illustrative concept</span>
        )}
        <button
          type="button"
          className={styles.bar}
          onClick={() => add(product.slug, size)}
          aria-label={`Quick add ${product.name}${size === "M" ? " in size M" : ""}`}
        >
          <span className={styles.barLabel}>Quick add +</span>
        </button>
      </div>
      {product.featured && <span className={styles.badge}>Featured</span>}
      <div className={styles.info}>
        <MotionLink href={href} className={styles.name}>
          {product.name}
        </MotionLink>
        <span className={styles.infoMeta}>
          <span className={styles.meta}>{product.category}</span>
          <span className={styles.price}>{product.price}</span>
        </span>
      </div>
    </article>
  );
}
