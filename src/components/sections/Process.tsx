"use client";

import { useEffect, useRef, useState } from "react";
import { useInView } from "framer-motion";
import styles from "./Process.module.css";
import { process } from "@/data/home";

/** Count-up for the stat values — starts when scrolled into view. */
function CountUp({ value, format }: { value: number; format?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const start = performance.now();
    const duration = 1400;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(value * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, value]);

  const text = format ? display.toLocaleString("en-GB") : String(display);
  return (
    <span ref={ref} className={styles.statValue}>
      {text}
    </span>
  );
}

/**
 * The process — scroll-filled statement (GSAP-free approximation:
 * per-word color fills as the section scrolls, via scroll progress),
 * then a 4-column stats row with top rule and count-ups.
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

        <dl className={styles.stats}>
          {process.stats.map((stat) => (
            <div key={stat.caption} className={styles.stat}>
              <dd className={styles.statValueRow}>
                <CountUp value={stat.value} format={"format" in stat ? stat.format : undefined} />
                {"suffix" in stat && stat.suffix && <span>{stat.suffix}</span>}
              </dd>
              <dt className={styles.statCaption}>{stat.caption}</dt>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
