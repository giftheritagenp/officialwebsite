"use client";

import styles from "./Reviews.module.css";
import type { HomepageTestimonials } from "@/lib/cms";
import { motion } from "framer-motion";
import { useScrollRegion } from "@/lib/useScrollRegion";
import { enterContainer, enterItem } from "@/lib/motion";

/**
 * Reviews — rating headline (count-up) plus a horizontal snap scroller
 * of bordered cards (quote / name / city / item bought). Card width is
 * responsive (340px on desktop, fluid below) and height is a min-height
 * floor only — cards grow with their copy on every screen size rather
 * than clipping it. See Reviews.module.css.
 * The section shows nothing until real testimonials exist in the CMS.
 */
export function Reviews({ reviews }: { reviews: HomepageTestimonials }) {
  const { ref, regionProps } = useScrollRegion("Customer reviews — scroll for more");
  if (!reviews.items.length) return null;

  return (
    <section className={styles.section} aria-label="Reviews">
      <div className="wrap">
        <div className={styles.head}>
          <p className={`label-mono ${styles.label}`}>{reviews.label}</p>
          <h2 className={`mona h2 ${styles.title}`}>{reviews.title}</h2>

          <div className={styles.figures}>
            <div className={styles.figure}>
              <span className={styles.figureValue}>{reviews.rating.toFixed(1)}</span>
              <span className={styles.figureCaption}>{reviews.ratingCaption}</span>
            </div>
            <div className={styles.figure}>
              <span className={styles.figureValue}>{reviews.count}</span>
              <span className={styles.figureCaption}>{reviews.countCaption}</span>
            </div>
          </div>
        </div>

        <motion.div
          ref={ref}
          {...regionProps}
          className={styles.scroller}
          variants={enterContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-60px" }}
        >
          {reviews.items.map((r) => (
            <motion.figure key={r.id} className={styles.card} variants={enterItem}>
              <span className={styles.stars} aria-label={`${r.rating} out of 5 stars`}>
                {"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}
              </span>
              <blockquote className={styles.quote}>“{r.quote}”</blockquote>
              <figcaption className={styles.caption}>
                <span className={styles.name}>
                  {r.name}{r.city ? ` — ${r.city}` : ""}
                </span>
                <span className={styles.bought}>Bought: {r.bought}</span>
              </figcaption>
            </motion.figure>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
