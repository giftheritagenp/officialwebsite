"use client";

import Image, { type StaticImageData } from "next/image";
import styles from "./Hero.module.css";
import { Button } from "@/components/ui/Button";
import { hero as homeHero } from "@/data/home";
import { motion } from "framer-motion";
import { enter } from "@/lib/motion";

// The uploaded `Hero 02.webp` in source assets — the homepage background.
import heroBackground from "../../assets/images/Hero 02.webp";

type HeroCopy = {
  eyebrow: string;
  title: string;
  /** Optional supporting paragraph under the headline; the homepage omits it. */
  description?: string;
  ctaPrimary: string;
  ctaSecondary: string;
  /** Collection landings add a labelled row under the actions; the homepage has none. */
  meta?: readonly (string | { title: string; description: string })[];
};

type Props = {
  content?: HeroCopy;
  image?: string | StaticImageData;
  conceptImage?: boolean;
  primaryHref?: string;
  secondaryHref?: string;
  sectionLabel?: string;
  layout?: "home" | "collection";
};

/**
 * Shared hero composition: Mona Sans headline over a veiled image, with an
 * optional supporting paragraph and actions on the left, and — on collection
 * landings only — a labelled mono row at the bottom. The homepage uses the
 * uploaded Hero 02.webp background, sets light copy in the bottom-left corner
 * and has no bottom row or supporting paragraph.
 */
export function Hero({
  content = homeHero,
  image = heroBackground,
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
          {/* The homepage background is the uploaded Hero 02.webp. */}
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

        {content.description && (
          <p className={styles.description}>{content.description}</p>
        )}

        <div className={styles.actions}>
          <Button variant="primary" href={primaryHref}>
            {content.ctaPrimary}
          </Button>
          <Button variant="secondary" href={secondaryHref}>
            {content.ctaSecondary}
          </Button>
        </div>

        {/* The homepage hero ends after the actions; collection landings keep
            their own labelled row. */}
        {content.meta && content.meta.length > 0 && (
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
        )}
      </div>
    </section>
  );
}
