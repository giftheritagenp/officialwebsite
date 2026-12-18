"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./Process.module.css";
import { process } from "@/data/home";

/**
 * The process — scroll-filled statement (GSAP-free approximation:
 * per-word color fills as the section scrolls, via scroll progress).
 */
export function Process() {
  const sectionRef = useRef<HTMLElement>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        const vh = window.innerHeight;
        // 0 when section top hits 85% of viewport, 1 when it passes 35%
        const p = (vh * 0.85 - rect.top) / (vh * 0.5 + rect.height * 0.35);
        setProgress(Math.min(Math.max(p, 0), 1));
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  const words = process.statement.split(" ");
  const filled = Math.round(progress * words.length);

  return (
    <section ref={sectionRef} className={styles.section} aria-label="The process">
      <div className="wrap">
        <p className={`label-mono ${styles.label}`}>{process.label}</p>

        <p className={`mona h1-alt ${styles.statement}`}>
          {words.map((w, i) => (
            <span
              key={i}
              className={styles.word}
              style={{ color: i < filled ? "var(--ink)" : "var(--ink-statement)" }}
            >
              {w}{" "}
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}
