"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Makes a horizontally scrolling container reachable by keyboard.
 *
 * Scroll containers only exist at some breakpoints (mobile snap rows), and a
 * `tabindex` on a non-scrolling grid would add a pointless tab stop on
 * desktop. This measures the element and only exposes the region props while
 * it actually overflows, re-checking on resize and content change.
 */
export function useScrollRegion(label: string) {
  const ref = useRef<HTMLDivElement>(null);
  const [overflowing, setOverflowing] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const measure = () => setOverflowing(el.scrollWidth > el.clientWidth + 1);
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const child of Array.from(el.children)) observer.observe(child);

    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  return {
    ref,
    regionProps: overflowing
      ? { tabIndex: 0, role: "region" as const, "aria-label": label }
      : {},
  };
}
