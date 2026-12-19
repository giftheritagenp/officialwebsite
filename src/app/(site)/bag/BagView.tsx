"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHead } from "@/components/layout/PageHead";
import {
  FREE_SHIPPING_THRESHOLD,
  deliveryChargeFor,
  formatPrice,
} from "@/data/site";
import { productForLine, restoreCart, useCart, type CartLine } from "@/lib/cart";
import { adoptRecoveryToken } from "@/lib/crm/cart-client";
import styles from "../inner.module.css";
import bag from "./bag.module.css";

export function BagView() {
  const { lines, subtotal, setQty, remove, ready } = useCart();
  const [restoreMessage, setRestoreMessage] = useState("");
  const delivery = deliveryChargeFor(subtotal);

  useEffect(() => {
    if (!ready) return;
    const token = new URLSearchParams(window.location.hash.slice(1)).get("bag");
    if (!token) return;
    // A fragment is never sent to the server or in Referer headers. Remove it
    // from the address bar/history before sending the token in the POST body.
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    let active = true;
    void fetch("/api/crm/cart", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "restore", token }),
    }).then(async (res) => {
      const data: unknown = await res.json();
      if (!active) return;
      if (res.ok && data && typeof data === "object" && "lines" in data && Array.isArray(data.lines)) {
        const adopted = await adoptRecoveryToken(token);
        if (!active) return;
        restoreCart(data.lines as CartLine[]);
        setRestoreMessage(adopted
          ? "Your saved bag has been restored. Prices are checked again at checkout."
          : "Bag restored, but we could not replace your previous saved bag. Please remove it at checkout.");
      } else setRestoreMessage("That saved bag has expired. Please start a new one.");
    }).catch(() => { if (active) setRestoreMessage("Could not restore the bag. Please try again later."); });
    return () => { active = false; };
  }, [ready]);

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

      {restoreMessage && <p className={styles.lead} role="status">{restoreMessage}</p>}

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
              const product = productForLine(line);
              if (!product) return null;
              return (
                <li key={`${line.slug}-${line.size}`} className={bag.line}>
                  <Link href={`/shop/${line.slug}`} className={bag.thumb}>
                    <Image
                      src={product.img}
                      alt={product.imagePending ? `Photo coming soon for ${product.name}` : product.conceptImage ? `Illustrative concept for ${product.name}` : product.name}
                      fill
                      sizes="120px"
                    />
                  </Link>
                  <div className={bag.info}>
                    <Link href={`/shop/${line.slug}`} className={bag.name}>
                      {product.name}
                    </Link>
                    <span className={bag.meta}>
                      {product.category} · {line.size === "One size" ? "One size" : `Size ${line.size}`}
                      {product.conceptImage && " · Illustrative concept"}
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
                {delivery === 0 ? "Free" : formatPrice(delivery)}
              </span>
            </div>
            <div className={`${bag.row} ${bag.total}`}>
              <span>Total</span>
              <span>
                {formatPrice(subtotal + delivery)}
              </span>
            </div>
            {subtotal > 0 && delivery > 0 && (
              <p className={bag.hint}>
                {formatPrice(FREE_SHIPPING_THRESHOLD + 1 - subtotal)} more for free delivery.
              </p>
            )}
            <Link href="/checkout" className={styles.add}>
              Checkout
            </Link>
            <p className={bag.hint}>
              Cash on delivery inside Kathmandu Valley. Discount codes are
              applied at checkout.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}
