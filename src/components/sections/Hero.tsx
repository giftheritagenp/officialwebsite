"use client";

import { Fragment } from "react";
import Image from "next/image";
import styles from "./Hero.module.css";
import { Button } from "@/components/ui/Button";
import { hero } from "@/data/home";
import { motion } from "framer-motion";
import { enter } from "@/lib/motion";

/**
 * Hero — bone, min-height 620/600, full-viewport on desktop.
 * Mono eyebrow, word-wrapped Mona headline (chars stagger in),
 * supporting copy, CTAs left, 4-column mono meta row at the bottom.
 */
export function Hero() {
  const words = hero.title.split(" ");
  const offsets = words.map((_, index) =>
    words.slice(0, index).reduce((count, word) => count + word.length + 1, 0),
  );

  return (
    <section className={styles.hero} aria-label="Hero">
      <div className={`wrap ${styles.inner}`}>
        <p className={`label-mono ${styles.eyebrow}`}>{hero.eyebrow}</p>

        <h1 className={`mona h1-hero ${styles.title}`} aria-label={hero.title}>
          <span className={styles.charRow} aria-hidden="true">
            {words.map((word, wordIndex) => (
              <Fragment key={wordIndex}>
                {wordIndex > 0 && " "}
                <span className={styles.word}>
                  {Array.from(word).map((char, i) => (
                    <motion.span
                      key={i}
                      className={styles.char}
                      initial={{ opacity: 0, y: "0.35em" }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ ...enter, delay: 0.15 + (offsets[wordIndex] + i) * 0.035 }}
                    >
                      {char}
                    </motion.span>
                  ))}
                </span>
              </Fragment>
            ))}
          </span>
        </h1>

        <p className={styles.description}>{hero.description}</p>

        <div className={styles.actions}>
          <Button variant="primary" href="/shop">
            {hero.ctaPrimary}
          </Button>
          <Button variant="secondary" href="/shop?drop=core-batch">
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

      {/* soft wash of the hero garment shot, bottom right — decorative */}
      <div className={styles.wash} aria-hidden="true">
        <Image
          src="/images/candle-trio.jpg"
          alt=""
          fill
          sizes="(max-width: 810px) 100vw, 40vw"
          className={styles.washImg}
        />
      </div>
    </section>
  );
}
