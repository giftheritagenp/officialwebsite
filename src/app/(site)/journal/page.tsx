import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PageHead } from "@/components/layout/PageHead";
import { articles } from "@/data/site";
import styles from "../inner.module.css";

export const metadata: Metadata = {
  title: "Journal — BATCH®",
  description: "Style notes from the studio: what the street is wearing, and how to wear it.",
};

export default function JournalPage() {
  return (
    <div className={styles.page}>
      <PageHead
        label="( Style notes )"
        title="Journal"
        lead="Occasional notes on fit, colour and care — written in the studio, not by a marketing department."
        aside={<span className={styles.count}>{articles.length} entries</span>}
      />

      <div className={styles.cards}>
        {articles.map((a) => (
          <article key={a.slug} className={styles.card}>
            <Link href={`/journal/${a.slug}`} className={styles.cardImg} aria-label={a.title}>
              <Image src={a.img} alt="" fill sizes="(max-width: 809px) 100vw, 33vw" />
            </Link>
            <div className={styles.cardMeta}>
              <span>{a.category}</span>
              <span>{a.read}</span>
              <span>{a.date}</span>
            </div>
            <h2 className={styles.cardTitle}>
              <Link href={`/journal/${a.slug}`}>{a.title}</Link>
            </h2>
            <p className={styles.cardExcerpt}>{a.excerpt}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
