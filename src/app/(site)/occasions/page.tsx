import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/layout/PageHead";
import { CatalogueGrid } from "@/components/ui/CatalogueGrid";
import { brand } from "@/data/home";
import { occasions } from "@/data/occasions";
import { allProducts } from "@/data/site";
import styles from "../inner.module.css";

export const metadata: Metadata = {
  title: `Occasions — ${brand.name}`,
  description: "Find considered gifts for Dashain, Tihar, weddings, housewarmings, birthdays and corporate occasions.",
};

type Search = { occasion?: string | string[] };

async function Results({ searchParams }: { searchParams: Promise<Search> }) {
  const { occasion } = await searchParams;
  const selected = occasions.find((item) => item.slug === occasion);
  const slugs = new Set((selected ? [selected] : occasions).flatMap((item) => item.productSlugs));
  const products = allProducts.filter((product) => slugs.has(product.slug));

  return (
    <>
      <PageHead
        label="( Gift by occasion )"
        title="Occasions"
        lead={selected?.description ?? "From celebrations to everyday gestures, find a gift for the moment. Choose an occasion to explore a considered edit."}
        aside={<span className={styles.count}>{products.length} pieces</span>}
      />
      <div className={styles.filterBar}>
        <nav className={styles.chips} aria-label="Filter by occasion">
          <Link
            href="/occasions"
            className={`${styles.chip} ${selected ? "" : styles.chipOn}`}
            aria-current={selected ? undefined : "page"}
          >
            All occasions
          </Link>
          {occasions.map((item) => {
            const on = selected?.slug === item.slug;
            return (
              <Link
                key={item.slug}
                href={`/occasions?occasion=${item.slug}`}
                className={`${styles.chip} ${on ? styles.chipOn : ""}`}
                aria-current={on ? "page" : undefined}
              >
                {item.title}
              </Link>
            );
          })}
        </nav>
        <span className={styles.count}>Free delivery over Rs 5,000</span>
      </div>
      <CatalogueGrid products={products} />
    </>
  );
}

export default function OccasionsPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <div className={styles.page}>
      <Suspense fallback={<PageHead label="( Gift by occasion )" title="Occasions" />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
