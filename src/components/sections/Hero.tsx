"use client";

import Image from "next/image";
import styles from "./Hero.module.css";
import { Button } from "@/components/ui/Button";
import { hero as homeHero } from "@/data/home";
import { motion } from "framer-motion";
import { enter } from "@/lib/motion";

type HeroCopy = {
  eyebrow: string;
  title: string;
  description: string;
  ctaPrimary: string;
  ctaSecondary: string;
  meta: readonly (string | { title: string; description: string })[];
};

type Props = {
  content?: HeroCopy;
  image?: string;
  conceptImage?: boolean;
  primaryHref?: string;
  secondaryHref?: string;
  sectionLabel?: string;
  layout?: "home" | "collection";
};

/**
 * Shared hero composition: Mona Sans headline over a softly veiled image,
 * supporting copy and actions on the left, four-part mono row at the bottom.
 * The homepage retains its exact Pexels photo and original layout by default.
 */
export function Hero({
  content = homeHero,
  image = "/images/hero-leaves-pexels-1084510.jpg",
  conceptImage = false,
  primaryHref = "/collection",
  secondaryHref = "/occasions",
  sectionLabel = "Hero",
  layout = "home",
}: Props = {}) {
  return (
    <section
      className={`${styles.hero} ${layout === "collection" ? styles.collectionHero : ""}`}
      aria-label={sectionLabel}
    >
      <div className={styles.background} aria-hidden="true">
        <div className={styles.imageFrame}>
          {/* The homepage default is the supplied Pexels 1084510 photo. */}
          <Image
            src={image}
            alt=""
            fill
            preload
            sizes={layout === "collection" ? "(max-width: 809px) 100vw, 65vw" : "100vw"}
            className={styles.backgroundImage}
          />
        </div>
        <span className={styles.backgroundVeil} />
      </div>
      {conceptImage && <span className={styles.conceptBadge}>Illustrative concept</span>}
      <div className={`wrap ${styles.inner}`}>
        <p className={`label-mono ${styles.eyebrow}`}>{content.eyebrow}</p>

        <h1 className={`mona h1-hero ${styles.title}`}>{content.title}</h1>

        <p className={styles.description}>{content.description}</p>

        <div className={styles.actions}>
          <Button variant="primary" href={primaryHref}>
            {content.ctaPrimary}
          </Button>
          <Button variant="secondary" href={secondaryHref}>
            {content.ctaSecondary}
          </Button>
        </div>

        <ul className={styles.meta}>
          {content.meta.map((item, i) => (
            <motion.li
              key={typeof item === "string" ? item : item.title}
              className={`label-mono ${styles.metaItem}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...enter, delay: 0.5 + i * 0.08 }}
            >
              <span className={styles.metaIndex}>0{i + 1}</span>
              {typeof item === "string" ? item : (
                <span className={styles.metaCopy}>
                  <strong className={styles.metaHeading}>{item.title}</strong>
                  <span className={styles.metaDescription}>{item.description}</span>
                </span>
              )}
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  );
}
