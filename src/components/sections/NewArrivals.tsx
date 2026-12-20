"use client";

import styles from "./NewArrivals.module.css";
import { SectionHead } from "@/components/ui/SectionHead";
import { ProductCard } from "@/components/ui/ProductCard";
import type { Product } from "@/data/home";
import { motion } from "framer-motion";
import { enterContainer, enterItem } from "@/lib/motion";

/** One editorial feature next to four smaller cards, from the live catalogue. */
export function NewArrivals({ products }: { products: Product[] }) {
  const [featured, ...moreArrivals] = products;
  if (!featured) return null;

  return (
    <section id="shop" className={styles.section} aria-label="New arrivals">
      <div className="wrap">
        <SectionHead label="( Just landed )" title="New arrivals" cta="View all" ctaHref="/shop?filter=new" bold />

        <motion.div
          className={styles.layout}
          variants={enterContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
        >
          <motion.div className={styles.featured} variants={enterItem}>
            <ProductCard product={featured} priority variant="feature" />
          </motion.div>

          <motion.div
            className={styles.supportGrid}
            role="group"
            aria-label="More new arrivals"
            variants={enterContainer}
          >
            {moreArrivals.map((product, index) => (
              <motion.div key={product.slug} variants={enterItem}>
                <ProductCard product={product} priority={index === 0} variant="arrival" />
              </motion.div>
            ))}
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
