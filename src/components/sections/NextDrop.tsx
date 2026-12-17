"use client";

import styles from "./NextDrop.module.css";
import { Button } from "@/components/ui/Button";
import { nextDrop } from "@/data/home";
import { motion } from "framer-motion";
import { enterContainer, enterItem } from "@/lib/motion";

/** Next drop — full-width rust band with headline, copy and CTA. */
export function NextDrop() {
  return (
    <section id="drops" className={styles.section} aria-label="Next drop">
      <div className={`wrap ${styles.inner}`}>
        <motion.div
          className={styles.copy}
          variants={enterContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
        >
          <motion.p className={`label-mono ${styles.eyebrow}`} variants={enterItem}>
            {nextDrop.eyebrow}
          </motion.p>
          <motion.h2 className={`mona h2 ${styles.title}`} variants={enterItem}>
            {nextDrop.title}
          </motion.h2>
          <motion.p className={styles.lede} variants={enterItem}>
            {nextDrop.copy}
          </motion.p>
          <motion.div variants={enterItem}>
            <Button variant="secondary" href="/shop?drop=core-batch">
              {nextDrop.cta}
            </Button>
          </motion.div>
        </motion.div>

        {/* oversized drop numeral as a background graphic */}
        <motion.span
          className={`mona ${styles.numeral}`}
          aria-hidden="true"
          initial={{ opacity: 0, x: 40 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.7, ease: [0, 0, 0.58, 1] }}
        >
          02
        </motion.span>
      </div>
    </section>
  );
}
