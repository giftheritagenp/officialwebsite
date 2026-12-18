"use client";

import Image from "next/image";
import styles from "./Instagram.module.css";
import { SectionHead } from "@/components/ui/SectionHead";
import { brand, instagram } from "@/data/home";
import { motion } from "framer-motion";
import { enterContainer, enterItem } from "@/lib/motion";
import { useScrollRegion } from "@/lib/useScrollRegion";

/** Six desktop tiles; on mobile the same images form a looping photo slider. */
export function Instagram() {
  const { ref, regionProps } = useScrollRegion("Instagram image slider — focus to pause the motion");

  return (
    <section className={styles.section} aria-label="Instagram">
      <div className="wrap">
        <SectionHead label={instagram.label} title={instagram.title} cta={instagram.cta} ctaHref="https://instagram.com" />
        <p className={styles.copy}>{instagram.copy}</p>
      </div>

      <motion.div
        ref={ref}
        {...regionProps}
        className={styles.viewport}
        variants={enterContainer}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-40px" }}
      >
        <div className={styles.track}>
          {[0, 1].map((copy) => (
            <div key={copy} className={styles.group} aria-hidden={copy > 0 ? true : undefined}>
              {instagram.tiles.map((tile) => (
                <motion.a
                  key={tile.img}
                  href={tile.conceptImage ? undefined : "https://instagram.com"}
                  target={tile.conceptImage ? undefined : "_blank"}
                  rel={tile.conceptImage ? undefined : "noopener noreferrer"}
                  tabIndex={copy > 0 ? -1 : undefined}
                  className={styles.tile}
                  variants={enterItem}
                >
                  <Image
                    className={styles.img}
                    src={tile.img}
                    alt={copy > 0 ? "" : tile.conceptImage
                      ? "Illustrative candle or candle-jar concept"
                      : `Post by ${tile.handle}`}
                    fill
                    sizes="(max-width: 599px) 72vw, (max-width: 809px) 320px, 17vw"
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
            </div>
          ))}
        </div>
      </motion.div>

      <p className={`label-mono ${styles.hashtag}`}>{brand.hashtag}</p>
    </section>
  );
}
