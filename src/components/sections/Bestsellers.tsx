"use client";

import styles from "./Bestsellers.module.css";
import { SectionHead } from "@/components/ui/SectionHead";
import { ProductCard } from "@/components/ui/ProductCard";
import { bestsellers } from "@/data/home";
import { motion } from "framer-motion";
import { useScrollRegion } from "@/lib/useScrollRegion";
import { enterContainer, enterItem } from "@/lib/motion";

/** Bestsellers — 5-column grid of product cards. */
export function Bestsellers() {
  const { ref, regionProps } = useScrollRegion("Bestsellers — scroll for more products");

  return (
    <section className={styles.section} aria-label="Bestsellers">
      <div className="wrap">
        <SectionHead label="( Most worn )" title="Bestsellers" cta="Shop all" ctaHref="/shop" />

        <motion.div
          ref={ref}
          {...regionProps}
          className={styles.grid}
          variants={enterContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
        >
          {bestsellers.map((p) => (
            <motion.div key={p.slug} variants={enterItem}>
              <ProductCard product={p} variant="grid" />
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
