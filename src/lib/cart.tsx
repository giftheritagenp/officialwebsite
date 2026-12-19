"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { Product } from "@/data/home";
import { getProduct } from "@/data/site";
import { syncRecoveryBag } from "@/lib/crm/cart-client";

export type CartLine = { slug: string; size: string; qty: number; product?: Product };

/** CMS-only products need a snapshot for the client-side bag after navigation.
 * Existing Shop items still resolve from their checked-in catalogue entries.
 * Checkout always re-resolves a CMS-only product and its price on the server. */
export function productForLine(line: CartLine): Product | undefined {
  return getProduct(line.slug) ?? (line.product?.slug === line.slug ? line.product : undefined);
}

const STORAGE_KEY = "batch.cart.v1";
const EMPTY: CartLine[] = [];

/**
 * A tiny module-level store rather than context + effects: `useSyncExternalStore`
 * gives an empty server snapshot (so the header cannot mismatch on hydration)
 * and the browser value once mounted, with no setState-in-effect.
 */
let lines: CartLine[] = EMPTY;
let ready = false;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  } catch {
    // private mode or quota: the cart still works for this session
  }
}

function hydrate() {
  if (ready) return;
  ready = true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) lines = parsed as CartLine[];
    }
  } catch {
    // corrupt payload: start empty rather than crashing the chrome
  }
  notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  hydrate();
  return () => {
    listeners.delete(listener);
  };
}

function commit(next: CartLine[]) {
  lines = next;
  persist();
  notify();
  syncRecoveryBag(next);
}

function priceOf(price: string) {
  return Number(price.replace(/[^0-9.]/g, "")) || 0;
}

export function addToCart(slug: string, size: string, product?: Product) {
  const known = getProduct(slug);
  const snapshot = !known && product?.slug === slug ? product : undefined;
  if (!known && !snapshot) return;

  const i = lines.findIndex((l) => l.slug === slug && l.size === size);
  if (i === -1) {
    commit([...lines, { slug, size, qty: 1, ...(snapshot && { product: snapshot }) }]);
    return;
  }
  const next = [...lines];
  next[i] = { ...next[i], qty: Math.min(next[i].qty + 1, 99), ...(snapshot && { product: snapshot }) };
  commit(next);
}

export function setLineQty(slug: string, size: string, qty: number) {
  commit(
    qty <= 0
      ? lines.filter((l) => !(l.slug === slug && l.size === size))
      : lines.map((l) =>
          l.slug === slug && l.size === size ? { ...l, qty: Math.min(qty, 99) } : l
        )
  );
}

export function removeLine(slug: string, size: string) {
  commit(lines.filter((l) => !(l.slug === slug && l.size === size)));
}

export function clearCart() {
  commit(EMPTY);
}

/** The restore URL contains only a bearer capability in the hash. Merge with
 * existing local items so a reminder never destroys a newer browser bag. */
export function restoreCart(restored: CartLine[]) {
  const combined = [...lines];
  for (const line of restored.slice(0, 12)) {
    if (!line || typeof line.slug !== "string" || typeof line.size !== "string"
      || !Number.isInteger(line.qty) || line.qty < 1 || line.qty > 20) continue;
    const i = combined.findIndex((item) => item.slug === line.slug && item.size === line.size);
    if (i < 0) combined.push(line);
    else combined[i] = { ...combined[i], qty: Math.max(combined[i].qty, line.qty) }; // repeated link is idempotent
  }
  commit(combined);
}

export function useCart() {
  const current = useSyncExternalStore(
    subscribe,
    () => lines,
    () => EMPTY
  );
  const isReady = useSyncExternalStore(
    subscribe,
    () => ready,
    () => false
  );

  const count = useMemo(
    () => current.reduce((n, l) => n + l.qty, 0),
    [current]
  );
  const subtotal = useMemo(
    () =>
      current.reduce((n, l) => {
        const product = productForLine(l);
        return n + (product ? priceOf(product.price) * l.qty : 0);
      }, 0),
    [current]
  );

  const add = useCallback((slug: string, size: string, product?: Product) => addToCart(slug, size, product), []);
  const setQty = useCallback(
    (slug: string, size: string, qty: number) => setLineQty(slug, size, qty),
    []
  );
  const remove = useCallback((slug: string, size: string) => removeLine(slug, size), []);
  const clear = useCallback(() => clearCart(), []);

  return { lines: current, count, subtotal, add, setQty, remove, clear, ready: isReady };
}
