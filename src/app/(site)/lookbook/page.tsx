import type { Metadata } from "next";
import Image from "next/image";
import { PageHead } from "@/components/layout/PageHead";
import { lookbookShots } from "@/data/site";
import styles from "../inner.module.css";

export const metadata: Metadata = {
  title: "Lookbook — BATCH®",
  description: "Chapter 03, Late Hours: the Core Batch shot after closing time in Bethnal Green.",
};

export default function LookbookPage() {
  return (
    <div className={styles.page}>
      <PageHead
        label="( Lookbook )"
        title="Late Hours"
        lead="Chapter 03 of the Core Batch. Shot on a Tuesday night in Bethnal Green, after the shop had shut and the lights were the only thing keeping the room warm."
      />

      <div className={styles.lookGrid}>
        {lookbookShots.map((shot, i) => (
          <figure key={shot.img + i} style={{ margin: 0 }}>
            <div
              className={`${styles.lookShot} ${i === 2 ? styles.lookWide : ""}`}
            >
              <Image
                src={shot.img}
                alt={shot.caption}
                fill
                sizes={i === 2 ? "100vw" : "(max-width: 809px) 100vw, 50vw"}
                priority={i < 2}
              />
            </div>
            <figcaption className={styles.lookCaption}>
              <strong>{shot.caption}</strong>
              <span>{shot.credit}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
