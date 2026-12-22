import type { Metadata } from "next";
import { RichText } from "@payloadcms/richtext-lexical/react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { brand } from "@/data/home";
import { getJournalArticle, getJournalArticles } from "@/lib/seo-content";
import { pageMetadata, uploadedImage } from "@/lib/seo-metadata";
import { blogContentConverters } from "@/components/blog/BlogContentBlocks";
import { articleEntity, JsonLd, pageGraph, publicationDate } from "@/lib/structured-data";
import styles from "../../inner.module.css";

/** Prerender published articles; new ones are rendered on their first visit. */
export async function generateStaticParams() {
  return (await getJournalArticles()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await getJournalArticle(slug);
  return article
    ? pageMetadata({
        seo: article.seo,
        path: `/journal/${slug}`,
        title: `${article.title} — ${brand.name} Journal`,
        description: article.excerpt,
        image: article.img.endsWith(".svg") ? null : article.img,
        type: "article",
        publishedTime: publicationDate(article),
      })
    : { title: `Not found — ${brand.name}`, robots: { index: false } };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await getJournalArticle(slug);
  if (!article) notFound();
  const heroAlt = article.conceptImage
    ? `Illustrative concept for ${article.title}`
    : uploadedImage(article.seo?.featuredImage)?.alt || "";

  const path = `/journal/${slug}`;
  return (
    <div className={styles.page}>
      <JsonLd graph={pageGraph({
        path, name: article.title, description: article.excerpt,
        parents: [{ name: "Journal", path: "/journal" }],
        mainEntity: articleEntity(path, article),
      })} />
      <div className={styles.articleHead}>
        <Link href="/journal" className={styles.back}>
          ← All entries
        </Link>
        <div className={styles.articleMeta}>
          <span>{article.category}</span>
          <span>{article.read}</span>
          <span>{article.date}</span>
        </div>
        <h1 className={styles.articleTitle}>{article.title}</h1>
        <p className={styles.lead}>{article.excerpt}</p>
      </div>

      <div className={styles.articleHero}>
        <Image
          src={article.img}
          alt={heroAlt}
          fill
          sizes="100vw"
          priority
        />
        {article.conceptImage && <span className={styles.imageBadge}>Illustrative concept</span>}
      </div>

      <div className={styles.articleBody}>
        <div className={styles.prose}>
          {article.richBody ? <RichText data={article.richBody} converters={blogContentConverters} disableContainer /> : article.body?.map((block, i) => (
            <section key={i} style={{ display: "contents" }}>
              {block.heading && <h2>{block.heading}</h2>}
              {block.paragraphs.map((p) => (
                <p key={p.slice(0, 24)}>{p}</p>
              ))}
            </section>
          ))}
        </div>
        <p className={styles.note} style={{ marginTop: 40 }}>
          <Link href="/shop" style={{ textDecoration: "underline" }}>
            Shop the collection
          </Link>
        </p>
      </div>
    </div>
  );
}
