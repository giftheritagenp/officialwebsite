"use client";

import Image from "next/image";
import styles from "./Categories.module.css";
import { SectionHead } from "@/components/ui/SectionHead";
import { categories } from "@/data/home";
import { collectionHref } from "@/data/collection-pages";
import { motion } from "framer-motion";
import { enterContainer, enterItem } from "@/lib/motion";

/** Find your fit — 3 tall ink cards (h640 desktop) with label + title + arrow. */
export function Categories() {
  return (
    <section className={styles.section} aria-label="Find your fit">
      <div className="wrap">
        <SectionHead label="( Shop by category )" title="Find your gift" cta="All categories" ctaHref="/collection" />

        <motion.div
          className={styles.grid}
          variants={enterContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
        >
          {categories.map((cat) => (
            <motion.a
              key={cat.slug}
              href={collectionHref(cat.slug)}
              className={styles.card}
              variants={enterItem}
            >
              <Image
                className={styles.img}
                src={cat.img}
                alt={cat.conceptImage ? `Illustrative concept for ${cat.title}` : cat.title}
                fill
                sizes="(max-width: 809px) 85vw, 33vw"
              />
              <span className={styles.shade} aria-hidden="true" />
              {cat.conceptImage && <span className={styles.conceptBadge}>Illustrative concept</span>}
              <span className={styles.cardBody}>
                <span className={styles.cardTitle}>{cat.title}</span>
                <span className={styles.cardDesc}>{cat.desc}</span>
                <span className={styles.arrow} aria-hidden="true">
                  →
                </span>
              </span>
            </motion.a>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
