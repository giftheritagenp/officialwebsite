"use client";

import Image from "next/image";
import styles from "./Instagram.module.css";
import { SectionHead } from "@/components/ui/SectionHead";
import { brand, instagram } from "@/data/home";
import { motion } from "framer-motion";
import { enterContainer, enterItem } from "@/lib/motion";
import { useScrollRegion } from "@/lib/useScrollRegion";

/** Six desktop tiles; on mobile the same images form a looping photo slider.
 * Renders nothing while no real tiles are configured. */
export function Instagram() {
  const { ref, regionProps } = useScrollRegion("Instagram image slider — focus to pause the motion");
  if (!instagram.tiles.length) return null;

  return (
    <section className={styles.section} aria-label="Instagram">
      <div className="wrap">
        <SectionHead label={instagram.label} title={instagram.title} cta={instagram.cta} ctaHref={brand.instagramUrl} />
        <p className={styles.copy}>{instagram.copy}</p>
      </div>

      <motion.div
        ref={ref}
        {...regionProps}
        className={styles.viewport}
        variants={enterContainer}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-40px" }}
      >
        <div className={styles.track}>
          {[0, 1].map((copy) => (
            <div key={copy} className={styles.group} aria-hidden={copy > 0 ? true : undefined}>
              {instagram.tiles.map((tile) => (
                <motion.a
                  key={tile.img}
                  href={brand.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  tabIndex={copy > 0 ? -1 : undefined}
                  className={styles.tile}
                  variants={enterItem}
                >
                  <Image
                    className={styles.img}
                    src={tile.img}
                    alt={copy > 0 ? "" : tile.alt}
                    fill
                    sizes="(max-width: 305px) 220px, (max-width: 444px) 72vw, (max-width: 809px) 320px, (max-width: 1199px) 33vw, 17vw"
                  />
                  <span className={styles.overlay}>
                    <span className={styles.handle}>{brand.instagramHandle}</span>
                  </span>
                </motion.a>
              ))}
            </div>
          ))}
        </div>
      </motion.div>

      <p className={`label-mono ${styles.hashtag}`}>{brand.hashtag}</p>
    </section>
  );
}
