"use client";

import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import styles from "./ProductCard.module.css";
import type { Product } from "@/data/home";
import { useCart } from "@/lib/cart";

type Props = {
  product: Product;
  className?: string;
  priority?: boolean;
  /**
   * "feature" — the large New arrivals editorial image with overlaid details.
   * "arrival" — the four smaller New arrivals cards with compact details.
   * "grid" — catalogue cards use 225px photos on phones, 425px otherwise;
   * Bestsellers uses compact 4:5 photos on phones and tablets.
   */
  variant?: "feature" | "arrival" | "grid";
  /** Uses the shared slate border and white image mat on Bestsellers/catalogue cards. */
  framed?: boolean;
  /** Bestsellers uses compact editorial content at phone/tablet widths only. */
  mobileEditorial?: boolean;
};

/**
 * Product card: image with hover cross-fade, product details, and a sliding
 * "Quick add" bar. The editorial feature places its details over the image.
 */
export function ProductCard({ product, className, priority, variant = "grid", framed, mobileEditorial }: Props) {
  const { add } = useCart();
  const href = `/shop/${product.slug}`;
  const size = product.category === "Apparel" ? "M" : "One size";
  const imageSizes = variant === "feature"
    ? "(max-width: 1023px) calc(100vw - 32px), (max-width: 1439px) 50vw, 688px"
    : variant === "arrival"
      ? "(max-width: 1023px) 50vw, (max-width: 1439px) 25vw, 336px"
      : mobileEditorial
        ? "(max-width: 599px) calc((100vw - 84px) / 2), (max-width: 809px) calc((100vw - 122px) / 3), (max-width: 1199px) 33vw, (max-width: 1439px) 25vw, 342px"
        // Catalogue grids are 2 columns on phones, 3 through tablets and 4 on
        // desktop. The old "80vw" told the browser a phone card was nearly
        // full-bleed, so it downloaded a 1080px rendition for a 153px card.
        : "(max-width: 809px) calc((100vw - 84px) / 2), (max-width: 1199px) 30vw, (max-width: 1439px) 22vw, 300px";

  return (
    <article
      className={cn(styles.card, className)}
      data-variant={variant}
      data-featured={product.featured ? "true" : undefined}
      data-framed={framed ? "true" : undefined}
      data-mobile-editorial={mobileEditorial ? "true" : undefined}
    >
      {/* the quick-add button cannot live inside the card link, so both sit in
          a positioned wrapper that clips the slide */}
      <div className={styles.mediaWrap}>
        <Link
          href={href}
          className={styles.media}
          aria-label={variant === "feature" ? undefined : product.name}
        >
          <Image
            className={styles.img}
            src={product.img}
            alt={product.imagePending ? `Photo coming soon for ${product.name}` : product.name}
            fill
            sizes={imageSizes}
            priority={priority}
          />
          <Image
            className={cn(styles.img, styles.imgHover)}
            src={product.imgHover}
            alt=""
            aria-hidden="true"
            fill
            sizes={imageSizes}
          />
          {variant === "feature" && (
            <div className={styles.featureCopy}>
              {product.featured && <span className={styles.featureEyebrow}>( Featured )</span>}
              <h3 className={styles.featureName}>{product.name}</h3>
              <span className={styles.featurePrice}>{product.price}</span>
            </div>
          )}
        </Link>
        <button
          type="button"
          className={styles.bar}
          onClick={() => add(product.slug, size, product)}
          aria-label={`Quick add ${product.name}${size === "M" ? " in size M" : ""}`}
        >
          <span className={styles.barLabel}>Quick add +</span>
        </button>
      </div>
      {variant !== "feature" && product.featured && <span className={styles.badge}>Featured</span>}
      {variant !== "feature" && (
        <div className={styles.info}>
          <Link href={href} className={styles.name}>
            {product.name}
          </Link>
          <span className={styles.infoMeta}>
            <span className={styles.price}>{product.price}</span>
          </span>
        </div>
      )}
    </article>
  );
}
