import type { Metadata } from "next";
import Image from "next/image";
import { PageHead } from "@/components/layout/PageHead";
import { brand, process } from "@/data/home";
import { pageMetadata } from "@/lib/seo-metadata";
import { JsonLd, pageGraph } from "@/lib/structured-data";
import styles from "../inner.module.css";

const lead = `${brand.legal} is a Bhaktapur studio offering hand-poured candles, aesthetic bowls, premium candle jars, cold-process soaps, warm lighting and heavyweight apparel — gift-wrapped by hand.`;
export const metadata: Metadata = pageMetadata({
  path: "/about",
  title: `About — ${brand.name}`,
  description:
    "Gift Heritage Nepal is a Bhaktapur studio offering hand-poured candles, aesthetic bowls, premium candle jars, cold-process soaps, warm lighting and heavyweight apparel.",
});

export default function AboutPage() {
  return (
    <div className={styles.page}>
      <JsonLd graph={pageGraph({ path: "/about", kind: "AboutPage", name: "Made to be given", description: lead })} />
      <PageHead
        label="( About )"
        title="Made to be given"
        lead={lead}
      />

      <div className={styles.articleBody}>
        <div className={styles.prose}>
          <p>{process.statement}</p>

          <h2>Why small batches</h2>
          <p>
            We put together gift boxes in small batches so each one gets the
            attention it deserves. When a scent or a favorite design sells
            through, we do not rush a restock: the next batch is chosen with
            the same care, and it takes as long as it takes.
          </p>

          <h2>From Bhaktapur to your door</h2>
          <p>
            Orders are packed in the studio and sent by courier across Nepal.
            Inside Kathmandu Valley that usually means two days; elsewhere, three
            to five. Everything is wrapped in kraft paper and tied with jute, so
            it arrives ready to hand over — no gift bag required.
          </p>

          <h2>What we offer</h2>
          <p>
            Candles and soaps are made in-house. Aesthetic bowls and premium
            candle jars are selected for their gift-worthy design, lighting is
            hammered by a metalsmith in Patan, and the apparel is cut from
            heavyweight cotton and garment-dyed in small runs. Five categories,
            one standard.
          </p>
        </div>

        <div className={styles.wideImage}>
          <Image
            src="/images/glass-candle-trio.jpg"
            alt="Illustrative concept of a candle gift set"
            fill
            sizes="100vw"
          />
          <span className={styles.imageBadge}>Illustrative concept</span>
        </div>
        <p className={styles.note} style={{ marginTop: 12 }}>Concept only — not a photo of an actual product.</p>
      </div>
    </div>
  );
}
