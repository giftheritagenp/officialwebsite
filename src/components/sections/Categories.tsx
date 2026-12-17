"use client";

import Image from "next/image";
import styles from "./Categories.module.css";
import { SectionHead } from "@/components/ui/SectionHead";
import { categories } from "@/data/home";
import { motion } from "framer-motion";
import { useScrollRegion } from "@/lib/useScrollRegion";
import { enterContainer, enterItem } from "@/lib/motion";

/** Find your fit — 3 tall ink cards (h640 desktop) with label + title + arrow. */
export function Categories() {
  const { ref, regionProps } = useScrollRegion("Categories — scroll for more");

  return (
    <section className={styles.section} aria-label="Find your fit">
      <div className="wrap">
        <SectionHead label="( Shop by category )" title="Find your fit" cta="All categories" />

        <motion.div
          ref={ref}
          {...regionProps}
          className={styles.grid}
          variants={enterContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
        >
          {categories.map((cat) => (
            <motion.a
              key={cat.slug}
              href="#"
              className={styles.card}
              variants={enterItem}
            >
              <Image
                className={styles.img}
                src={cat.img}
                alt={cat.title}
                fill
                sizes="(max-width: 809px) 85vw, 33vw"
              />
              <span className={styles.shade} aria-hidden="true" />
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
