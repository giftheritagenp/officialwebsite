"use client";

import Image from "next/image";
import styles from "./Instagram.module.css";
import { SectionHead } from "@/components/ui/SectionHead";
import { brand, instagram } from "@/data/home";
import { motion } from "framer-motion";
import { enterContainer, enterItem } from "@/lib/motion";

/** Instagram — 6-col zero-gap square tiles with hover handle overlay. */
export function Instagram() {
  return (
    <section className={styles.section} aria-label="Instagram">
      <div className="wrap">
        <SectionHead label={instagram.label} title={instagram.title} cta={instagram.cta} ctaHref="https://instagram.com" />
        <p className={styles.copy}>{instagram.copy}</p>
      </div>

      <motion.div
        className={styles.grid}
        variants={enterContainer}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-40px" }}
      >
        {instagram.tiles.map((tile) => (
          <motion.a
            key={tile.img}
            href={tile.conceptImage ? undefined : "https://instagram.com"}
            target={tile.conceptImage ? undefined : "_blank"}
            rel={tile.conceptImage ? undefined : "noopener noreferrer"}
            className={styles.tile}
            variants={enterItem}
          >
            <Image
              className={styles.img}
              src={tile.img}
              alt={tile.conceptImage ? "Illustrative candle or candle-jar concept" : `Post by ${tile.handle}`}
              fill
              sizes="(max-width: 809px) 50vw, 17vw"
            />
            {tile.conceptImage ? (
              <span className={styles.conceptBadge}>Illustrative concept</span>
            ) : (
              <span className={styles.overlay}>
                <span className={styles.handle}>{tile.handle}</span>
              </span>
            )}
          </motion.a>
        ))}
      </motion.div>

      <p className={`label-mono ${styles.hashtag}`}>{brand.hashtag}</p>
    </section>
  );
}
