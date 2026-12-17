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
            <motion.div
              className={styles.media}
              initial={{ clipPath: "inset(100% 0 0 0)" }}
              whileInView={{ clipPath: "inset(0% 0 0 0)" }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ ...enter, duration: 0.8, delay: i * 0.1 }}
            >
              <Image
                className={styles.img}
                src={ed.img}
                alt=""
                fill
                sizes="(max-width: 809px) 100vw, 50vw"
              />
            </motion.div>
            <div className={styles.body}>
              <motion.p className={`label-mono ${styles.eyebrow}`} variants={enterItem}>
                {ed.eyebrow}
              </motion.p>
              <motion.h3 className={`mona h3 ${styles.title}`} variants={enterItem}>
                {ed.title}
              </motion.h3>
              <motion.div variants={enterItem}>
                <Button variant="secondary" href="#">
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
