"use client";

import Image from "next/image";
import styles from "./Journal.module.css";
import { SectionHead } from "@/components/ui/SectionHead";
import { journal } from "@/data/home";
import type { JournalArticle } from "@/lib/seo-content";
import { MotionLink } from "@/lib/motionLink";
import { motion } from "framer-motion";
import { enterContainer, enterItem } from "@/lib/motion";

/** Journal — 3-col cards (image 400×340 on bone, panel on #f8f9fa section bg). */
export function Journal({ articles }: { articles: JournalArticle[] }) {
  if (!articles.length) return null;
  return (
    <section className={styles.section} aria-label="Journal">
      <div className="wrap">
        <SectionHead label={journal.label} title={journal.title} cta={journal.cta} ctaHref="/journal" />

        <motion.div
          className={styles.grid}
          variants={enterContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
        >
          {articles.slice(0, 3).map((item) => (
            <MotionLink
              key={item.slug}
              href={`/journal/${item.slug}`}
              className={styles.card}
              variants={enterItem}
            >
              <span className={styles.media}>
                <Image
                  className={styles.img}
                  src={item.img}
                  alt={item.conceptImage ? `Illustrative concept for ${item.title}` : ""}
                  fill
                  sizes="(max-width: 809px) 92vw, 33vw"
                />
                {item.conceptImage && <span className={styles.conceptBadge}>Illustrative concept</span>}
              </span>
              <span className={styles.cardBody}>
                <span className={styles.metaline}>
                  {item.category} — {item.read}
                </span>
                <span className={styles.cardTitle}>{item.title}</span>
                <span className={styles.excerpt}>{item.excerpt}</span>
              </span>
            </MotionLink>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
