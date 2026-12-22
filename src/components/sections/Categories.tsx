"use client";

import Image from "next/image";
import styles from "./Categories.module.css";
import { SectionHead } from "@/components/ui/SectionHead";
import { motion } from "framer-motion";
import { enterContainer, enterItem } from "@/lib/motion";
import { MotionLink } from "@/lib/motionLink";

export type CategoryCard = {
  slug: string;
  title: string;
  desc: string;
  img: string;
};

/** Homepage category cards, built from the live collection records. */
export function Categories({ categories }: { categories: CategoryCard[] }) {
  if (!categories.length) return null;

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
            <MotionLink
              key={cat.slug}
              href={`/collection?category=${encodeURIComponent(cat.slug)}`}
              prefetch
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
            </MotionLink>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
