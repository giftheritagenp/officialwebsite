import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PageHead } from "@/components/layout/PageHead";
import { brand, process, reviews } from "@/data/home";
import styles from "../inner.module.css";

export const metadata: Metadata = {
  title: "About — BATCH®",
  description:
    "Batch Supply Co. is a London studio making heavyweight jersey, garment-dyed in small batches.",
};

const stats = [
  { num: "280", label: "gsm jersey" },
  { num: "2×", label: "dye passes" },
  { num: "1,200", label: "pieces per batch" },
  { num: "30", label: "day returns" },
];

export default function AboutPage() {
  return (
    <div className={styles.page}>
      <PageHead
        label="( About )"
        title="Built to wear"
        lead={`${brand.legal} is a small London studio making heavyweight jersey the slow way: cut and sewn first, then dyed as a finished garment.`}
      />

      <div className={styles.articleBody}>
        <div className={styles.prose}>
          <p>{process.statement}</p>
          <h2>Why garment-dyed</h2>
          <p>
            Dyeing a finished piece means the seams take more colour than the
            panels, so the stitching reads a shade darker and the whole garment
            looks worn-in from the first wear. It also means the fabric has
            already been through its shrink, so the tee you buy is the tee you
            keep.
          </p>
          <h2>Small batches, honestly</h2>
          <p>
            Every drop is 1,200 pieces or fewer. When a colour sells through we
            do not restock it — the next batch gets a different one. That keeps
            the studio small, the colours interesting, and the waste low enough
            to be proud of.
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
            src="/images/editorial-1.jpg"
            alt="The Core Batch laid out in the studio"
            fill
            sizes="100vw"
          />
        </div>

        <section className={styles.section} id="stockists" style={{ paddingInline: 0 }}>
          <h2 className={styles.sectionTitle}>Stockists</h2>
          <div className={styles.prose}>
            <p>
              The full range is carried by our own studio and a short list of
              shops that will let you try a piece on before you buy it.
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
              <tr><td>London</td><td>Batch Studio, Unit 4, 62 Wharf Road</td><td>2024</td></tr>
              <tr><td>Berlin</td><td>Neukölln Supply</td><td>2025</td></tr>
              <tr><td>Copenhagen</td><td>Nørre Cloth</td><td>2025</td></tr>
              <tr><td>Tokyo</td><td>Shimokitazawa Batch</td><td>2026</td></tr>
            </tbody>
          </table>
          <p className={styles.note} style={{ marginTop: 20 }}>
            Want to stock BATCH®? Email{" "}
            <a href={`mailto:${brand.email}`} style={{ textDecoration: "underline" }}>
              {brand.email}
            </a>
            .
          </p>
        </section>

        <section className={styles.section} style={{ paddingInline: 0 }}>
          <h2 className={styles.sectionTitle}>Worn by</h2>
          <div className={styles.prose}>
            <p>
              “{reviews.items[0]?.quote}” — {reviews.items[0]?.name}, {reviews.items[0]?.city}
            </p>
            <p>
              <Link href="/shop" style={{ textDecoration: "underline" }}>
                Shop the Core Batch
              </Link>
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
