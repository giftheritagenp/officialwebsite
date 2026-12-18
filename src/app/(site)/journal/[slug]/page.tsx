import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { articles, getArticle } from "@/data/site";
import { brand } from "@/data/home";
import styles from "../../inner.module.css";

export function generateStaticParams() {
  return articles.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getArticle(slug);
  return article
    ? { title: `${article.title} — ${brand.name} Journal`, description: article.excerpt }
    : { title: `Not found — ${brand.name}` };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getArticle(slug);
  if (!article) notFound();

  return (
    <div className={styles.page}>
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
          alt={article.conceptImage ? `Illustrative concept for ${article.title}` : ""}
          fill
          sizes="100vw"
          priority
        />
        {article.conceptImage && <span className={styles.imageBadge}>Illustrative concept</span>}
      </div>

      <div className={styles.articleBody}>
        <div className={styles.prose}>
          {article.body.map((block, i) => (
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
