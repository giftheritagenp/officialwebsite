"use client";

import Image from "next/image";
import styles from "./Hero.module.css";
import { Button } from "@/components/ui/Button";
import { hero } from "@/data/home";
import { motion } from "framer-motion";
import { enter } from "@/lib/motion";

/**
 * Hero — full-bleed photograph, min-height 620/600, full-viewport on desktop.
 * Geist Mono headline stays visible by default over the softly veiled photo;
 * supporting copy, CTAs left, 4-column mono meta row at the bottom.
 */
export function Hero() {
  return (
    <section className={styles.hero} aria-label="Hero">
      {/* Local copy of https://images.pexels.com/photos/1084510/pexels-photo-1084510.jpeg */}
      <div className={styles.background} aria-hidden="true">
        <Image
          src="/images/hero-leaves-pexels-1084510.jpg"
          alt=""
          fill
          preload
          sizes="100vw"
          className={styles.backgroundImage}
        />
        <span className={styles.backgroundVeil} />
      </div>
      <div className={`wrap ${styles.inner}`}>
        <p className={`label-mono ${styles.eyebrow}`}>{hero.eyebrow}</p>

        <h1 className={`mona h1-hero ${styles.title}`}>{hero.title}</h1>

        <p className={styles.description}>{hero.description}</p>

        <div className={styles.actions}>
          <Button variant="primary" href="/collection">
            {hero.ctaPrimary}
          </Button>
          <Button variant="secondary" href="/occasions">
            {hero.ctaSecondary}
          </Button>
        </div>

        <ul className={styles.meta}>
          {hero.meta.map((m, i) => (
            <motion.li
              key={m}
              className={`label-mono ${styles.metaItem}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...enter, delay: 0.5 + i * 0.08 }}
            >
              <span className={styles.metaIndex}>0{i + 1}</span>
              {m}
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  );
}
