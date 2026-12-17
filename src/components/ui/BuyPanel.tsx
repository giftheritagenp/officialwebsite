"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/lib/cart";
import type { Product } from "@/data/home";
import styles from "@/app/(site)/inner.module.css";

/** Size picker + add-to-bag. Size is required before the button unlocks. */
export function BuyPanel({ product, sizes }: { product: Product; sizes: string[] }) {
  const [size, setSize] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const { add } = useCart();

  return (
    <>
      <div className={styles.sizesHead}>
        <span id={`size-${product.slug}`}>Size</span>
        <Link href="/help#sizing" className={styles.back}>
          Size guide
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

      <button
        type="button"
        className={styles.add}
        disabled={!size}
        onClick={() => {
          if (!size) return;
          add(product.slug, size);
          setAdded(true);
        }}
      >
        {added ? "Added to bag" : size ? `Add to bag — ${size}` : "Select a size"}
      </button>

      <p className={styles.note} aria-live="polite">
        {added ? (
          <>
            {product.name} in {size} is in your bag.{" "}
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
