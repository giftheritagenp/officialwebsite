"use client";

import Link from "next/link";
import Image from "next/image";
import styles from "./Footer.module.css";
import { brand } from "@/data/home";
import { footerColumns } from "@/data/site";
import { motion } from "framer-motion";
import { hoverSpring } from "@/lib/motion";
import { RawSnippet } from "@/components/system/CodeSnippet";

/**
 * Footer — ink background, bone text. 5 link columns + legal row,
 * then the giant Mona wordmark scaled to container width.
 */
export function Footer({ snippet }: { snippet?: string } = {}) {
  return (
    <footer className={styles.footer}>
      <div className="wrap">
        <div className={styles.grid}>
          {footerColumns.map((col) => (
            <nav key={col.title} aria-label={col.title} className={styles.col}>
              <p className={styles.colTitle}>{col.title}</p>
              <ul className={styles.colList}>
                {col.links.map((link) => (
                  <li key={link.label}>
                    {link.external ? (
                      <a
                        href={link.href}
                        className={styles.colLink}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {link.label}
                        <span className={styles.external}>↗</span>
                      </a>
                    ) : (
                      <motion.a
                        href={link.href}
                        className={styles.colLink}
                        initial={false}
                        whileHover="hover"
                        transition={hoverSpring}
                      >
                        {link.label}
                        <motion.span
                          className={styles.underline}
                          variants={{ hover: { scaleX: 1 } }}
                          style={{ originX: 0 }}
                          transition={hoverSpring}
                        />
                      </motion.a>
                    )}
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
            {[
              { label: "Privacy", href: "/legal/privacy" },
              { label: "Terms", href: "/legal/terms" },
            ].map((l) => (
              <li key={l.label}>
                <Link href={l.href} className={styles.legalLink}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* container-query wrapper: the brand mark is sized as a share of
            this box so it anchors the footer at any width */}
        <div className={styles.wordmarkBox}>
          <Link href="/" className={styles.wordmark} aria-label={brand.name}>
            {/* The uploaded brand mark, inverted for the ink footer. */}
            <Image
              src="/brand/website-logo.svg"
              alt=""
              width={240}
              height={240}
              className={styles.wordmarkLogo}
            />
          </Link>
        </div>

        {/* admin → Code snippets → Footer. Rendered last inside <footer>. */}
        <RawSnippet html={snippet ?? ""} id="cms-footer" />
      </div>
    </footer>
  );
}
