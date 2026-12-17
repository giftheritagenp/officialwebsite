"use client";

import styles from "./NewArrivals.module.css";
import { SectionHead } from "@/components/ui/SectionHead";
import { ProductCard } from "@/components/ui/ProductCard";
import { newArrivals } from "@/data/home";
import { motion } from "framer-motion";
import { enterContainer, enterItem } from "@/lib/motion";

/** New arrivals — 2-column wide product cards with image swap. */
export function NewArrivals() {
  return (
    <section id="shop" className={styles.section} aria-label="New arrivals">
      <div className="wrap">
        <SectionHead label="( Just landed )" title="New arrivals" cta="View all" ctaHref="/shop?filter=new" bold />

        <motion.div
          className={styles.grid}
          variants={enterContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
        >
          {newArrivals.map((p, i) => (
            <motion.div key={p.slug} variants={enterItem}>
              <ProductCard product={p} priority={i < 2} variant="feature" />
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
