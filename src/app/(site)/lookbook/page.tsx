import type { Metadata } from "next";
import Image from "next/image";
import { PageHead } from "@/components/layout/PageHead";
import { lookbookShots } from "@/data/site";
import { brand } from "@/data/home";
import styles from "../inner.module.css";

export const metadata: Metadata = {
  title: `Lookbook — ${brand.name}`,
  description: "Heritage: apparel photographed in Patan with illustrative candle, bowl and candle-jar gifting ideas.",
};

export default function LookbookPage() {
  return (
    <div className={styles.page}>
      <PageHead
        label="( Lookbook )"
        title="Late Hours"
        lead="Chapter 03. Heavyweight tees and retro shirting photographed in Patan, alongside illustrative gift-pairing concepts for candles, aesthetic bowls and premium candle jars."
      />

      <div className={styles.lookGrid}>
        {lookbookShots.map((shot, i) => (
          <figure key={shot.img + i} style={{ margin: 0 }}>
            <div
              className={`${styles.lookShot} ${i === 2 ? styles.lookWide : ""}`}
            >
              <Image
                src={shot.img}
                alt={shot.conceptImage ? `Illustrative concept: ${shot.caption}` : shot.caption}
                fill
                sizes={i === 2 ? "100vw" : "(max-width: 809px) 100vw, 50vw"}
                priority={i < 2}
              />
              {shot.conceptImage && <span className={styles.imageBadge}>Illustrative concept</span>}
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
