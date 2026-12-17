import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/layout/PageHead";
import { legalPages } from "@/data/site";
import { brand } from "@/data/home";
import styles from "../../inner.module.css";

export function generateStaticParams() {
  return Object.keys(legalPages).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = legalPages[slug];
  return page
    ? { title: `${page.title} — ${brand.name}` }
    : { title: `Not found — ${brand.name}` };
}

export default async function LegalPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = legalPages[slug];
  if (!page) notFound();

  return (
    <div className={styles.page}>
      <PageHead label={`( Updated ${page.updated} )`} title={page.title} />
      <div className={styles.articleBody}>
        <div className={styles.prose}>
          {page.body.map((p) => (
            <p key={p.slice(0, 24)}>{p}</p>
          ))}
        </div>
      </div>
    </div>
  );
}
