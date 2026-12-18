"use client";

import Image from "next/image";
import styles from "./Editorial.module.css";
import { Button } from "@/components/ui/Button";
import { editorials } from "@/data/home";
import { motion } from "framer-motion";
import { enter, enterContainer, enterItem } from "@/lib/motion";

/**
 * Editorial duo — two ink panels (h860 desktop), image reveal on scroll,
 * eyebrow + display title + CTA bottom-left.
 */
export function Editorial() {
  return (
    <section className={styles.section} aria-label="Editorial">
      <div className={`wrap ${styles.grid}`}>
        {editorials.map((ed, i) => (
          <motion.article
            key={ed.title}
            className={styles.panel}
            variants={enterContainer}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-60px" }}
          >
            <div className={styles.media}>
              <Image
                className={styles.img}
                src={ed.img}
                alt={ed.conceptImage ? "Illustrative concept for the gift edit" : ""}
                fill
                sizes="(max-width: 809px) 100vw, 50vw"
              />
              {/* Cover wipes upward to reveal the image. Chosen over animating
                  clip-path on .media: a clipped ancestor keeps the lazy image
                  out of the intersection area, so it would never load. */}
              <motion.span
                className={styles.cover}
                aria-hidden="true"
                initial={{ scaleY: 1 }}
                whileInView={{ scaleY: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ ...enter, duration: 0.8, delay: i * 0.1 }}
              />
            </div>
            {ed.conceptImage && <span className={styles.conceptBadge}>Illustrative concept</span>}
            <div className={styles.body}>
              <motion.p className={`label-mono ${styles.eyebrow}`} variants={enterItem}>
                {ed.eyebrow}
              </motion.p>
              <motion.h3 className={`mona h3 ${styles.title}`} variants={enterItem}>
                {ed.title}
              </motion.h3>
              <motion.div variants={enterItem}>
                <Button variant="secondary" href={i === 0 ? "/shop?drop=core-batch" : "/lookbook"}>
                  {ed.cta}
                </Button>
              </motion.div>
            </div>
          </motion.article>
        ))}
      </div>
    </section>
  );
}
