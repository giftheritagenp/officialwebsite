import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/layout/PageHead";
import { CatalogueGrid } from "@/components/ui/CatalogueGrid";
import { categories, brand } from "@/data/home";
import { allProducts, productCategorySlug, shopFilters } from "@/data/site";
import { collectionHref } from "@/data/collection-pages";
import styles from "../inner.module.css";

export const metadata: Metadata = {
  title: `Collection — ${brand.name}`,
  description: "Shop candles, aesthetic bowls, premium candle jars, soaps, lights and apparel by collection at Gift Heritage Nepal.",
};

type Search = { category?: string | string[] };

async function Results({ searchParams }: { searchParams: Promise<Search> }) {
  const { category } = await searchParams;
  const selected = categories.find((item) => item.slug === category);
  const active = selected?.slug ?? "";
  const products = active
    ? allProducts.filter((product) => productCategorySlug(product) === active)
    : allProducts;

  return (
    <>
      <PageHead
        label="( Browse by collection )"
        title="Collection"
        lead={selected?.desc ?? "Explore our candles, aesthetic bowls, premium candle jars, soaps, lighting and apparel. Choose a collection to narrow the catalogue."}
        aside={<span className={styles.count}>{products.length} pieces</span>}
      />
      <div className={styles.filterBar}>
        <nav className={styles.chips} aria-label="Filter by collection">
          {shopFilters.map((filter) => {
            const on = active === filter.value;
            return (
              <Link
                key={filter.label}
                href={filter.value ? collectionHref(filter.value) : "/collection"}
                className={`${styles.chip} ${on ? styles.chipOn : ""}`}
                aria-current={on ? "page" : undefined}
              >
                {filter.label}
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

export default function CollectionPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <div className={styles.page}>
      <Suspense fallback={<PageHead label="( Browse by collection )" title="Collection" />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
