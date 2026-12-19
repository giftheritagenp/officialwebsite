import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/layout/PageHead";
import { legalPages } from "@/data/site";
import { brand } from "@/data/home";
import { pageMetadata } from "@/lib/seo-metadata";
import { JsonLd, pageGraph } from "@/lib/structured-data";
import styles from "../../inner.module.css";

const legalSeo: Record<string, { title: string; description: string }> = {
  privacy: {
    title: "Privacy Policy | Gift Heritage Nepal",
    description: "Read how Gift Heritage Nepal collects, uses, stores and protects your personal information when you browse, shop or contact us.",
  },
  terms: {
    title: "Terms & Conditions | Gift Heritage Nepal",
    description: "Review the terms for shopping with Gift Heritage Nepal, including orders, payment, delivery, returns, product details and your responsibilities.",
  },
};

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
  const seo = legalSeo[slug];
  return page
    ? pageMetadata({
        path: `/legal/${slug}`,
        title: seo?.title ?? `${page.title} — ${brand.name}`,
        description: seo?.description ?? page.intro,
      })
    : { title: `Not found — ${brand.name}`, robots: { index: false } };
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
      <JsonLd graph={pageGraph({ path: `/legal/${slug}`, name: page.title, description: page.intro })} />
      <PageHead label={`( Updated ${page.updated} )`} title={page.title} />
      <div className={styles.articleBody}>
        <div className={styles.prose}>
          <p>{page.intro}</p>
          {page.sections.map((section) => (
            <section key={section.title} className={styles.legalSection}>
              <h2>{section.title}</h2>
              <p>{section.text}</p>
            </section>
          ))}
          <p className={styles.legalContact}>
            {page.contactPrompt} <a href={`mailto:${brand.email}`}>{brand.email}</a>.
          </p>
        </div>
      </div>
    </div>
  );
}
