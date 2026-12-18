"use client";

import styles from "./GiftingCTA.module.css";
import { Button } from "@/components/ui/Button";
import { giftingCTA } from "@/data/home";
import { motion } from "framer-motion";
import { enterContainer, enterItem } from "@/lib/motion";

/** Gift-focused call to action — full-width rust band with a real shop destination. */
export function GiftingCTA() {
  return (
    <section id="gifting" className={styles.section} aria-label="Thoughtful gifting">
      <div className={`wrap ${styles.inner}`}>
        <motion.div
          className={styles.copy}
          variants={enterContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
        >
          <motion.p className={`label-mono ${styles.eyebrow}`} variants={enterItem}>
            {giftingCTA.eyebrow}
          </motion.p>
          <motion.h2 className={`mona h2 ${styles.title}`} variants={enterItem}>
            {giftingCTA.title}
          </motion.h2>
          <motion.p className={styles.lede} variants={enterItem}>
            {giftingCTA.copy}
          </motion.p>
          <motion.div variants={enterItem}>
            <Button variant="secondary" href="/shop?filter=gift">
              {giftingCTA.cta}
            </Button>
          </motion.div>
        </motion.div>

        {/* subtle brand monogram replaces the numbered-release graphic */}
        <motion.span
          className={`mona ${styles.monogram}`}
          aria-hidden="true"
          initial={{ opacity: 0, x: 40 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.7, ease: [0, 0, 0.58, 1] }}
        >
          GHN
        </motion.span>
      </div>
    </section>
  );
}
