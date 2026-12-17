"use client";

import Image from "next/image";
import styles from "./Journal.module.css";
import { SectionHead } from "@/components/ui/SectionHead";
import { journal } from "@/data/home";
import { motion } from "framer-motion";
import { enterContainer, enterItem } from "@/lib/motion";

/** Journal — 3-col cards (image 400×340 on bone, panel on surface bg). */
export function Journal() {
  return (
    <section className={styles.section} aria-label="Journal">
      <div className="wrap">
        <SectionHead label={journal.label} title={journal.title} cta={journal.cta} />

        <motion.div
          className={styles.grid}
          variants={enterContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
        >
          {journal.items.map((item) => (
            <motion.a key={item.title} href="#" className={styles.card} variants={enterItem}>
              <span className={styles.media}>
                <Image
                  className={styles.img}
                  src={item.img}
                  alt=""
                  fill
                  sizes="(max-width: 809px) 92vw, 33vw"
                />
              </span>
              <span className={styles.cardBody}>
                <span className={styles.metaline}>
                  {item.category} — {item.read}
                </span>
                <span className={styles.cardTitle}>{item.title}</span>
                <span className={styles.excerpt}>{item.excerpt}</span>
              </span>
            </motion.a>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
