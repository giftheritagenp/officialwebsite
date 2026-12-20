"use client";

import { useEffect, useRef } from "react";
import styles from "./Process.module.css";
import { process } from "@/data/home";

const words = process.statement.split(" ");
const UNFILLED = "var(--ink-statement)";
const FILLED = "var(--ink)";

/**
 * The process — scroll-filled statement: words darken as the section travels
 * up the viewport.
 *
 * The fill is applied straight to the word nodes and only when the active word
 * changes. Deriving it from React state on every scroll frame (the previous
 * approach) re-rendered the whole paragraph during scrolling, which showed up
 * as hundreds of milliseconds of style recalculation — the single most
 * expensive thing on the page while a phone is being scrolled.
 */
export function Process() {
  const sectionRef = useRef<HTMLElement>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    let frame = 0;
    let inView = false;
    let lastFilled = -1;

    const paint = (filled: number) => {
      if (filled === lastFilled) return;
      lastFilled = filled;
      for (let i = 0; i < wordRefs.current.length; i += 1) {
        const node = wordRefs.current[i];
        if (!node) continue;
        const color = i < filled ? FILLED : UNFILLED;
        if (node.style.color !== color) node.style.color = color;
      }
    };

    const update = () => {
      frame = 0;
      if (!inView || document.visibilityState !== "visible") return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 when section top hits 85% of viewport, 1 when it passes 35%
      const p = (vh * 0.85 - rect.top) / (vh * 0.5 + rect.height * 0.35);
      paint(Math.round(Math.min(Math.max(p, 0), 1) * words.length));
    };

    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(update);
    };

    const visibility = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        // Re-sync when the section enters the viewport: the user may have
        // jumped straight to it with an anchor or a restored scroll position.
        if (inView) schedule();
      },
      { rootMargin: "15% 0px" },
    );
    visibility.observe(el);

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule();

    return () => {
      cancelAnimationFrame(frame);
      visibility.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <section ref={sectionRef} className={styles.section} aria-label="The process">
      <div className="wrap">
        <p className={`label-mono ${styles.label}`}>{process.label}</p>

        <p className={`mona h1-alt ${styles.statement}`}>
          {words.map((w, i) => (
            <span
              key={i}
              className={styles.word}
              ref={(node) => {
                wordRefs.current[i] = node;
              }}
              style={{ color: UNFILLED }}
            >
              {w}{" "}
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}
