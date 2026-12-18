import type { Metadata } from "next";
import Image from "next/image";
import { PageHead } from "@/components/layout/PageHead";
import { brand, process } from "@/data/home";
import styles from "../inner.module.css";

export const metadata: Metadata = {
  title: `About — ${brand.name}`,
  description:
    "Gift Heritage Nepal is a Bhaktapur studio making hand-poured candles, hand-thrown ceramics, cold-process soaps, warm lighting and heavyweight apparel.",
};

export default function AboutPage() {
  return (
    <div className={styles.page}>
      <PageHead
        label="( About )"
        title="Made to be given"
        lead={`${brand.legal} is a Bhaktapur studio making hand-poured candles, hand-thrown ceramics, cold-process soaps, warm lighting and heavyweight apparel — gift-wrapped by hand.`}
      />

      <div className={styles.articleBody}>
        <div className={styles.prose}>
          <p>{process.statement}</p>

          <h2>Why small batches</h2>
          <p>
            We make gift boxes in small batches so each one gets the attention
            it deserves. When a scent or a glaze sells through we do not rush a
            restock: the next batch is made the same way, by the same hands,
            and it takes as long as it takes.
          </p>

          <h2>From Bhaktapur to your door</h2>
          <p>
            Orders are packed in the studio and sent by courier across Nepal.
            Inside Kathmandu Valley that usually means two days; elsewhere, three
            to five. Everything is wrapped in kraft paper and tied with jute, so
            it arrives ready to hand over — no gift bag required.
          </p>

          <h2>What we make</h2>
          <p>
            Candles and soaps are made in-house, ceramics are thrown and glazed by
            two potters we have worked with since 2019, lighting is hammered by a
            metalsmith in Patan, and the apparel is cut from heavyweight cotton and
            garment-dyed in small runs. Five categories, one standard.
          </p>
        </div>

        <div className={styles.wideImage}>
          <Image
            src="/images/candle-trio.jpg"
            alt="Three handmade candles ready to give"
            fill
            sizes="100vw"
          />
        </div>
      </div>
    </div>
  );
}
