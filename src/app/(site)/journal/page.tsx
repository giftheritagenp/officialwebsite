import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PageHead } from "@/components/layout/PageHead";
import { getJournalArticles } from "@/lib/seo-content";
import { pageMetadata } from "@/lib/seo-metadata";
import { itemList, JsonLd, pageGraph } from "@/lib/structured-data";
import styles from "../inner.module.css";

const lead = "Occasional notes on gifting, care and how to wear what we make — written in the studio, not by a marketing department.";
export const metadata: Metadata = pageMetadata({
  path: "/journal",
  title: "Latest Guides and Stories: Gift Heritage Nepal.",
  description: "Explore Gift Heritage guides for custom DIY projects and stories from where you can get updates about gift and souvenir.",
});

export default async function JournalPage() {
  const articles = await getJournalArticles();
  return (
    <div className={styles.page}>
      <JsonLd graph={pageGraph({
        path: "/journal", name: "Journal", description: lead, kind: "CollectionPage",
        mainEntity: itemList("/journal", articles.map((article) => ({
          name: article.title, path: `/journal/${article.slug}`,
        }))),
      })} />
      <PageHead
        label="( The journal )"
        title="Journal"
        lead={lead}
        aside={<span className={styles.count}>{articles.length} entries</span>}
      />

      <div className={styles.cards}>
        {articles.length === 0 && (
          <p className={styles.empty}>The journal is being prepared. Please check back soon.</p>
        )}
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
