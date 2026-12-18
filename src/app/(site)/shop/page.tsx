import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/layout/PageHead";
import { ProductCard } from "@/components/ui/ProductCard";
import { allProducts, productCategorySlug, shopFilters } from "@/data/site";
import { brand } from "@/data/home";
import styles from "../inner.module.css";

export const metadata: Metadata = {
  title: `Shop — ${brand.name}`,
  description:
    "The full catalogue: hand-poured candles, aesthetic bowls, premium candle jars, cold-process soaps, warm lighting and heavyweight apparel.",
};

type Search = { category?: string; filter?: string; drop?: string };

/**
 * The results depend on the query string, so they stream in behind Suspense
 * rather than holding up the whole route's prerender.
 */
async function Results({ searchParams }: { searchParams: Promise<Search> }) {
  const { category = "", filter, drop } = await searchParams;

  let products = allProducts;
  if (category) products = products.filter((p) => productCategorySlug(p) === category);
  if (filter === "new") products = products.filter((p) => p.featured);
  if (filter === "gift") products = products.filter((p) => p.gift);

  return (
    <>
      <PageHead
        label={drop ? "( Gift boxes )" : "( Catalogue )"}
        title={drop ? "Gift edit" : "Shop"}
        lead={
          drop
            ? "The Dashain and Tihar gift edit: candles, aesthetic bowls, premium candle jars and soaps boxed and tied by hand in the studio."
            : "Explore hand-poured candles, aesthetic bowls, premium candle jars, cold-process soaps, warm lighting and heavyweight apparel."
        }
        aside={<span className={styles.count}>{products.length} pieces</span>}
      />

      <div className={styles.filterBar}>
        <div className={styles.chips}>
          {shopFilters.map((f) => {
            const href = f.value ? `/shop?category=${f.value}` : "/shop";
            const on = (category || "") === f.value;
            return (
              <Link
                key={f.label}
                href={href}
                className={`${styles.chip} ${on ? styles.chipOn : ""}`}
                aria-current={on ? "page" : undefined}
              >
                {f.label}
              </Link>
            );
          })}
          <Link
            href="/shop?filter=new"
            className={`${styles.chip} ${filter === "new" ? styles.chipOn : ""}`}
            aria-current={filter === "new" ? "page" : undefined}
          >
            New in
          </Link>
          <Link
            href="/shop?filter=gift"
            className={`${styles.chip} ${filter === "gift" ? styles.chipOn : ""}`}
            aria-current={filter === "gift" ? "page" : undefined}
          >
            Gift edit
          </Link>
        </div>
        <span className={styles.count}>Free delivery over Rs 5,000</span>
      </div>

      <div className={styles.grid}>
        {products.map((product, i) => (
          <ProductCard key={product.slug} product={product} priority={i < 4} />
        ))}
      </div>
    </>
  );
}

function Fallback() {
  return (
    <PageHead
      label="( Catalogue )"
      title="Shop"
      lead="Explore hand-poured candles, aesthetic bowls, premium candle jars, cold-process soaps, warm lighting and heavyweight apparel."
    />
  );
}

export default function ShopPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  return (
    <div className={styles.page}>
      <Suspense fallback={<Fallback />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
