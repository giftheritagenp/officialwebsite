"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { getProduct } from "@/data/site";

export type CartLine = { slug: string; size: string; qty: number };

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

export function addToCart(slug: string, size: string) {
  const i = lines.findIndex((l) => l.slug === slug && l.size === size);
  if (i === -1) {
    commit([...lines, { slug, size, qty: 1 }]);
    return;
  }
  const next = [...lines];
  next[i] = { ...next[i], qty: Math.min(next[i].qty + 1, 99) };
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
        const product = getProduct(l.slug);
        return n + (product ? priceOf(product.price) * l.qty : 0);
      }, 0),
    [current]
  );

  const add = useCallback((slug: string, size: string) => addToCart(slug, size), []);
  const setQty = useCallback(
    (slug: string, size: string, qty: number) => setLineQty(slug, size, qty),
    []
  );
  const remove = useCallback((slug: string, size: string) => removeLine(slug, size), []);
  const clear = useCallback(() => clearCart(), []);

  return { lines: current, count, subtotal, add, setQty, remove, clear, ready: isReady };
}
