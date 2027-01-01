"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/lib/cart";
import type { Product } from "@/data/home";
import { formatPrice, parsePrice, type ProductVariant } from "@/data/site";
import { hasVariantPricing, variantUnitPrice } from "@/lib/variant-price";
import styles from "@/app/(site)/inner.module.css";

/**
 * Size picker + add-to-bag. Size is required before the button unlocks, and the
 * chosen size carries its own CMS price when the editor set one — the same
 * price the checkout re-resolves on the server.
 */
export function BuyPanel({
  product,
  sizes,
  variants = [],
}: {
  product: Product;
  sizes: string[];
  variants?: ProductVariant[];
}) {
  const sized = sizes.length > 0;
  const [size, setSize] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const { add } = useCart();
  // one-size products (candles, bowls, jars, soaps, lighting) skip the picker
  const chosen = sized ? size : "One size";
  const basePrice = parsePrice(product.price);
  const priced = hasVariantPricing(variants);
  const unitPrice = variantUnitPrice(basePrice, variants, chosen);
  // Sizes priced individually need their exact amount spelled out, because the
  // page headline only reads "From Rs …".
  const showPrice = priced && sized;

  return (
    <>
      {sized ? (
        <>
          <div className={styles.sizesHead}>
            <span id={`size-${product.slug}`}>Size</span>
            <Link href="/help#contact" className={styles.back}>
              Ask about sizing
            </Link>
          </div>

          <div className={styles.sizes} role="group" aria-labelledby={`size-${product.slug}`}>
            {sizes.map((s) => (
              <button
                key={s}
                type="button"
                className={`${styles.size} ${size === s ? styles.sizeOn : ""}`}
                aria-pressed={size === s}
                onClick={() => {
                  setSize(s);
                  setAdded(false);
                }}
              >
                {s}
              </button>
            ))}
          </div>

          {showPrice && (
            <p className={styles.note} aria-live="polite">
              {size ? `${size} — ${formatPrice(unitPrice)}` : "Prices vary by size."}
            </p>
          )}
        </>
      ) : (
        <div className={styles.sizesHead}>
          <span>One size</span>
          <Link href="/help#shipping" className={styles.back}>
            Shipping
          </Link>
        </div>
      )}

      <button
        type="button"
        className={styles.add}
        disabled={sized && !size}
        onClick={() => {
          if (sized && !size) return;
          add(product.slug, chosen ?? "One size", product, unitPrice);
          setAdded(true);
        }}
      >
        {added
          ? "Added to bag"
          : sized
            ? size
              ? `Add to bag — ${size}`
              : "Select a size"
            : "Add to bag"}
      </button>

      <p className={styles.note} aria-live="polite">
        {added ? (
          <>
            {product.name}
            {sized ? ` in ${size}` : ""} is in your bag.{" "}
            <Link href="/bag" style={{ textDecoration: "underline" }}>
              View bag
            </Link>
          </>
        ) : (
          "In stock, dispatched within two working days."
        )}
      </p>
    </>
  );
}
