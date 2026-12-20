"use client";

import styles from "./Bestsellers.module.css";
import { SectionHead } from "@/components/ui/SectionHead";
import { ProductCard } from "@/components/ui/ProductCard";
import { type Product } from "@/data/home";
import { motion } from "framer-motion";
import { enterContainer, enterItem } from "@/lib/motion";

/**
 * Bestsellers — a responsive grid of product cards. Products come from the CMS
 * (admin → Products → "Show in Bestsellers"); the section hides when nothing
 * is flagged yet.
 */
export function Bestsellers({ products }: { products?: Product[] } = {}) {
  const list = (products ?? []).slice(0, 8);
  if (!list.length) return null;

  return (
    <section className={styles.section} aria-label="Bestsellers">
      <div className="wrap">
        <SectionHead label="( Most loved )" title="Bestsellers" cta="Shop all" ctaHref="/shop" bold />

        <motion.div
          className={styles.grid}
          variants={enterContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
        >
          {list.map((p) => (
            <motion.div key={p.slug} variants={enterItem}>
              <ProductCard product={p} variant="grid" framed mobileEditorial />
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
