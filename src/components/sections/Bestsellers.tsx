"use client";

import styles from "./Bestsellers.module.css";
import { SectionHead } from "@/components/ui/SectionHead";
import { ProductCard } from "@/components/ui/ProductCard";
import { bestsellers, type Product } from "@/data/home";
import { motion } from "framer-motion";
import { useScrollRegion } from "@/lib/useScrollRegion";
import { enterContainer, enterItem } from "@/lib/motion";

/**
 * Bestsellers — 5-column grid of product cards. Products come from the CMS
 * (admin → Products → "Show in Bestsellers"); the static list is the
 * build-time fallback when no database is reachable.
 */
export function Bestsellers({ products }: { products?: Product[] } = {}) {
  const list = products && products.length > 0 ? products : bestsellers;
  const { ref, regionProps } = useScrollRegion("Bestsellers — scroll for more products");

  return (
    <section className={styles.section} aria-label="Bestsellers">
      <div className="wrap">
        <SectionHead label="( Most loved )" title="Bestsellers" cta="Shop all" ctaHref="/shop" bold />

        <motion.div
          ref={ref}
          {...regionProps}
          className={styles.grid}
          variants={enterContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
        >
          {list.map((p) => (
            <motion.div key={p.slug} variants={enterItem}>
              <ProductCard product={p} variant="grid" framed />
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
