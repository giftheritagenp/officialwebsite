import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PageHead } from "@/components/layout/PageHead";
import { brand } from "@/data/home";
import { getJournalArticles } from "@/lib/seo-content";
import styles from "../inner.module.css";

export const metadata: Metadata = {
  title: `Journal — ${brand.name}`,
  description: "Notes from the Bhaktapur studio: gifting well, caring for what you keep, and wearing heritage pieces three ways.",
};

export default async function JournalPage() {
  const articles = await getJournalArticles();
  return (
    <div className={styles.page}>
      <PageHead
        label="( The journal )"
        title="Journal"
        lead="Occasional notes on gifting, care and how to wear what we make — written in the studio, not by a marketing department."
        aside={<span className={styles.count}>{articles.length} entries</span>}
      />

      <div className={styles.cards}>
        {articles.map((a) => (
          <article key={a.slug} className={styles.card}>
            <Link
              href={`/journal/${a.slug}`}
              className={styles.cardImg}
              aria-label={a.conceptImage ? `${a.title} — Illustrative concept` : a.title}
            >
              <Image
                src={a.img}
                alt={a.conceptImage ? `Illustrative concept for ${a.title}` : ""}
                fill
                sizes="(max-width: 809px) 100vw, 33vw"
              />
              {a.conceptImage && <span className={styles.imageBadge}>Illustrative concept</span>}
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
