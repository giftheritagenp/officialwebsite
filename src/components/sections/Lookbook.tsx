"use client";

import Image from "next/image";
import styles from "./Lookbook.module.css";
import { Button } from "@/components/ui/Button";
import { lookbook } from "@/data/home";
import { motion } from "framer-motion";
import { enterItem } from "@/lib/motion";

/** Lookbook — full-bleed ink panel (h900 desktop), centered text, reveal on scroll. */
export function Lookbook() {
  return (
    <section className={styles.section} aria-label="Lookbook">
      <div className={styles.media}>
        <Image
          className={styles.img}
          src={lookbook.img}
          alt=""
          fill
          sizes="100vw"
          priority={false}
        />
        <span className={styles.shade} aria-hidden="true" />
      </div>

      <motion.div
        className={styles.body}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-80px" }}
      >
        <motion.p className={`label-mono ${styles.eyebrow}`} variants={enterItem}>
          {lookbook.eyebrow}
        </motion.p>
        <motion.h2 className={`mona h1-alt ${styles.title}`} variants={enterItem}>
          {lookbook.title}
        </motion.h2>
        <motion.p className={styles.copy} variants={enterItem}>
          {lookbook.copy}
        </motion.p>
        <motion.div variants={enterItem} className={styles.cta}>
          <Button variant="secondary" href="/lookbook">
            {lookbook.cta}
          </Button>
        </motion.div>
      </motion.div>
    </section>
  );
}
