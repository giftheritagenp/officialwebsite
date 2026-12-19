"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/lib/cart";
import type { Product } from "@/data/home";
import styles from "@/app/(site)/inner.module.css";

/** Size picker + add-to-bag. Size is required before the button unlocks. */
export function BuyPanel({ product, sizes }: { product: Product; sizes: string[] }) {
  const sized = sizes.length > 0;
  const [size, setSize] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const { add } = useCart();
  // one-size products (candles, bowls, jars, soaps, lighting) skip the picker
  const chosen = sized ? size : "One size";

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
          add(product.slug, chosen ?? "One size", product);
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
