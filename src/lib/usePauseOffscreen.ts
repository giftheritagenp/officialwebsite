"use client";

import { useEffect, useRef } from "react";

/**
 * Marks an element `data-paused="true"` while it is off-screen so its CSS
 * animations can be halted.
 *
 * iOS keeps compositor-driven CSS animations ticking even when the element
 * cannot be seen (and an animated `width: max-content` track is a large,
 * permanently-composited layer). Pausing off-screen marquees removes that
 * background work without changing the visible motion.
 *
 * Pair with, for example:
 *   .section[data-paused="true"] .track { animation-play-state: paused; }
 */
export function usePauseOffscreen<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        el.dataset.paused = entry.isIntersecting ? "false" : "true";
      },
      { rootMargin: "200px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return ref;
}
