"use client";

import Link from "next/link";
import styles from "./Footer.module.css";
import { brand, footer } from "@/data/home";
import { motion } from "framer-motion";
import { hoverSpring } from "@/lib/motion";

/**
 * Footer — ink background, bone text. 5 link columns + legal row,
 * then the giant Mona wordmark scaled to container width.
 */
export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className="wrap">
        <div className={styles.grid}>
          {footer.columns.map((col) => (
            <nav key={col.title} aria-label={col.title} className={styles.col}>
              <p className={styles.colTitle}>{col.title}</p>
              <ul className={styles.colList}>
                {col.links.map((link) => (
                  <li key={link}>
                    <motion.a
                      href="#"
                      className={styles.colLink}
                      initial={false}
                      whileHover="hover"
                      transition={hoverSpring}
                    >
                      {link}
                      <motion.span
                        className={styles.underline}
                        variants={{ hover: { scaleX: 1 } }}
                        style={{ originX: 0 }}
                        transition={hoverSpring}
                      />
                    </motion.a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className={styles.legalRow}>
          <p className={styles.copy}>
            {brand.name} © 2026 {brand.legal}
          </p>
          <ul className={styles.legal}>
            {footer.legal.map((l) => (
              <li key={l}>
                <a href="#" className={styles.legalLink}>
                  {l}
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* container-query wrapper: the wordmark is sized as a share of this
            box so it fills the footer exactly like the reference (102%) */}
        <div className={styles.wordmarkBox}>
          <Link href="/" className={`mona ${styles.wordmark}`} aria-label={brand.name}>
            {brand.wordmark}
          </Link>
        </div>
      </div>
    </footer>
  );
}
