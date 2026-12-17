"use client";

import Image from "next/image";
import Link from "next/link";
import { PageHead } from "@/components/layout/PageHead";
import {
  FREE_SHIPPING_THRESHOLD,
  SHIPPING_FEE,
  formatPrice,
  getProduct,
} from "@/data/site";
import { useCart } from "@/lib/cart";
import styles from "../inner.module.css";
import bag from "./bag.module.css";

export function BagView() {
  const { lines, subtotal, setQty, remove, ready } = useCart();

  return (
    <div className={styles.page}>
      <PageHead
        label="( Your bag )"
        title="Bag"
        aside={
          <span className={styles.count}>
            {lines.reduce((n, l) => n + l.qty, 0)} items
          </span>
        }
      />

      {ready && lines.length === 0 && (
        <div className={styles.empty}>
          <p className={styles.lead}>Your bag is empty.</p>
          <Link href="/shop" className={styles.chip}>
            Browse the catalogue
          </Link>
        </div>
      )}

      {lines.length > 0 && (
        <div className={bag.wrap}>
          <ul className={bag.list}>
            {lines.map((line) => {
              const product = getProduct(line.slug);
              if (!product) return null;
              return (
                <li key={`${line.slug}-${line.size}`} className={bag.line}>
                  <Link href={`/shop/${line.slug}`} className={bag.thumb}>
                    <Image src={product.img} alt={product.name} fill sizes="120px" />
                  </Link>
                  <div className={bag.info}>
                    <Link href={`/shop/${line.slug}`} className={bag.name}>
                      {product.name}
                    </Link>
                    <span className={bag.meta}>
                      {product.category} · Size {line.size}
                    </span>
                    <div className={bag.qtyRow}>
                      <div className={bag.qty}>
                        <button
                          type="button"
                          aria-label={`Decrease quantity of ${product.name}`}
                          onClick={() => setQty(line.slug, line.size, line.qty - 1)}
                        >
                          −
                        </button>
                        <span aria-live="polite">{line.qty}</span>
                        <button
                          type="button"
                          aria-label={`Increase quantity of ${product.name}`}
                          onClick={() => setQty(line.slug, line.size, line.qty + 1)}
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        className={bag.remove}
                        onClick={() => remove(line.slug, line.size)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <span className={bag.price}>{product.price}</span>
                </li>
              );
            })}
          </ul>

          <aside className={bag.summary}>
            <div className={bag.row}>
              <span>Subtotal</span>
              <span>{formatPrice(subtotal)}</span>
            </div>
            <div className={bag.row}>
              <span>Shipping</span>
              <span>
                {subtotal >= FREE_SHIPPING_THRESHOLD ? "Free" : formatPrice(SHIPPING_FEE)}
              </span>
            </div>
            <div className={`${bag.row} ${bag.total}`}>
              <span>Total</span>
              <span>
                {formatPrice(
                  subtotal >= FREE_SHIPPING_THRESHOLD ? subtotal : subtotal + SHIPPING_FEE
                )}
              </span>
            </div>
            {subtotal > 0 && subtotal < FREE_SHIPPING_THRESHOLD && (
              <p className={bag.hint}>
                {formatPrice(FREE_SHIPPING_THRESHOLD - subtotal)} away from free delivery.
              </p>
            )}
            <button type="button" className={styles.add} disabled>
              Checkout — demo only
            </button>
            <p className={bag.hint}>
              This is a demonstration storefront: no payment is taken and no
              order is placed.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}
