"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { Product } from "@/data/home";

export type CartLine = {
  slug: string;
  size: string;
  qty: number;
  /** Unit price in NPR for this line's chosen size. Display only: checkout
   * re-resolves it from the CMS, so an edited value cannot change a total. */
  unitPrice?: number;
  product?: Product;
};

/** The bag keeps a snapshot of each CMS product for display after navigation.
 * Checkout always re-resolves the product and its price on the server. */
export function productForLine(line: CartLine): Product | undefined {
  return line.product?.slug === line.slug ? line.product : undefined;
}

function validUnitPrice(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
}

/** What one unit of this line costs. Lines saved before variant pricing
 * existed have no `unitPrice` and fall back to the product's display price. */
export function lineUnitPrice(line: CartLine): number {
  const stored = validUnitPrice(line.unitPrice);
  if (stored !== undefined) return stored;
  const product = productForLine(line);
  return product ? priceOf(product.price) : 0;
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
}

function priceOf(price: string) {
  return Number(price.replace(/[^0-9.]/g, "")) || 0;
}

export function addToCart(slug: string, size: string, product?: Product, unitPrice?: number) {
  const snapshot = product?.slug === slug ? product : undefined;
  if (!snapshot) return;
  const price = validUnitPrice(unitPrice);

  const i = lines.findIndex((l) => l.slug === slug && l.size === size);
  if (i === -1) {
    commit([...lines, { slug, size, qty: 1, ...(price !== undefined && { unitPrice: price }), product: snapshot }]);
    return;
  }
  const next = [...lines];
  next[i] = {
    ...next[i],
    qty: Math.min(next[i].qty + 1, 99),
    ...(price !== undefined && { unitPrice: price }),
    product: snapshot,
  };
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
    const restored = { ...line, unitPrice: validUnitPrice(line.unitPrice) };
    const i = combined.findIndex((item) => item.slug === restored.slug && item.size === restored.size);
    if (i < 0) combined.push(restored);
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
    () => current.reduce((n, l) => n + lineUnitPrice(l) * l.qty, 0),
    [current]
  );

  const add = useCallback(
    (slug: string, size: string, product?: Product, unitPrice?: number) =>
      addToCart(slug, size, product, unitPrice),
    []
  );
  const setQty = useCallback(
    (slug: string, size: string, qty: number) => setLineQty(slug, size, qty),
    []
  );
  const remove = useCallback((slug: string, size: string) => removeLine(slug, size), []);
  const clear = useCallback(() => clearCart(), []);

  return { lines: current, count, subtotal, add, setQty, remove, clear, ready: isReady };
}
