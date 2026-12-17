import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PageHead } from "@/components/layout/PageHead";
import { brand, process, reviews } from "@/data/home";
import styles from "../inner.module.css";

export const metadata: Metadata = {
  title: `About — ${brand.name}`,
  description:
    "Gift Heritage Nepal is a Kathmandu studio making hand-poured candles, hand-thrown ceramics, cold-process soaps, warm lighting and heavyweight apparel.",
};

const stats = [
  { num: "12", label: "makers in the workshop" },
  { num: "6", label: "weeks curing the soap" },
  { num: "1,200", label: "gift boxes a season" },
  { num: "7", label: "day returns" },
];

export default function AboutPage() {
  return (
    <div className={styles.page}>
      <PageHead
        label="( About )"
        title="Made to be given"
        lead={`${brand.legal} is a Kathmandu studio making hand-poured candles, hand-thrown ceramics, cold-process soaps, warm lighting and heavyweight apparel — gift-wrapped by hand.`}
      />

      <div className={styles.articleBody}>
        <div className={styles.prose}>
          <p>{process.statement}</p>

          <h2>Why small batches</h2>
          <p>
            A batch of 1,200 gift boxes is about what twelve people can make
            properly in a season. When a scent or a glaze sells through we do not
            rush a restock: the next batch is made the same way, by the same
            hands, and it takes as long as it takes.
          </p>

          <h2>From Thamel to your door</h2>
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

        <div className={styles.stats}>
          {stats.map((s) => (
            <div key={s.label} className={styles.stat}>
              <span className={styles.statNum}>{s.num}</span>
              <span className={styles.statLabel}>{s.label}</span>
            </div>
          ))}
        </div>

        <div className={styles.wideImage}>
          <Image
            src="/images/candle-trio.jpg"
            alt="Three handmade candles boxed in the Kathmandu workshop"
            fill
            sizes="100vw"
          />
        </div>

        <section className={styles.section} id="stockists" style={{ paddingInline: 0 }}>
          <h2 className={styles.sectionTitle}>Stockists</h2>
          <div className={styles.prose}>
            <p>
              The full range is carried at our own studio in Thamel and a short
              list of shops that will let you hold a piece before you buy it.
            </p>
          </div>
          <table className={styles.table} style={{ marginTop: 24 }}>
            <thead>
              <tr>
                <th scope="col">City</th>
                <th scope="col">Stockist</th>
                <th scope="col">Since</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>Kathmandu</td><td>Gift Heritage Studio, Thamel</td><td>2019</td></tr>
              <tr><td>Lalitpur</td><td>Patan House</td><td>2022</td></tr>
              <tr><td>Pokhara</td><td>Lakeside Curio</td><td>2024</td></tr>
              <tr><td>Kathmandu</td><td>Durbarmarg Gifts</td><td>2026</td></tr>
            </tbody>
          </table>
          <p className={styles.note} style={{ marginTop: 20 }}>
            Want to stock the range? Email{" "}
            <a href={`mailto:${brand.email}`} style={{ textDecoration: "underline" }}>
              {brand.email}
            </a>
            .
          </p>
        </section>

        <section className={styles.section} style={{ paddingInline: 0 }}>
          <h2 className={styles.sectionTitle}>Given by</h2>
          <div className={styles.prose}>
            <p>
              “{reviews.items[0]?.quote}” — {reviews.items[0]?.name}, {reviews.items[0]?.city}
            </p>
            <p>
              <Link href="/shop" style={{ textDecoration: "underline" }}>
                Shop the collection
              </Link>
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
