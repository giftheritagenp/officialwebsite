import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/layout/PageHead";
import { CatalogueGrid } from "@/components/ui/CatalogueGrid";
import { brand } from "@/data/home";
import { getCmsProducts, getShopFilters, type ShopFilter } from "@/lib/grouped-catalogue";
import { pageMetadata } from "@/lib/seo-metadata";
import { itemList, JsonLd, pageGraph } from "@/lib/structured-data";
import styles from "../inner.module.css";

type Search = { category?: string | string[]; filter?: string | string[] };
const shopLead = "Explore hand-poured candles, aesthetic bowls, premium candle jars, cold-process soaps, warm lighting and heavyweight apparel.";
const NEW_IN_LIMIT = 8;

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

/** Metadata and ItemList use exactly the same filtered set as the visible
 * CatalogueGrid. Query views canonically belong to Shop, but share links can
 * still reopen the actual filter. */
function shopView(search: Search, products: Awaited<ReturnType<typeof getCmsProducts>>, filters: ShopFilter[]) {
  const category = one(search.category) ?? "";
  const isNewIn = one(search.filter) === "new";
  const selectedCategory = filters.find((item) => item.value && item.value === category);
  let visible = category
    ? products.filter((product) => product.categorySlugs?.includes(category))
    : products;
  if (isNewIn) visible = visible.slice(0, NEW_IN_LIMIT);

  const title = selectedCategory ? selectedCategory.label : "Shop";
  const lead = selectedCategory
    ? `Explore ${selectedCategory.label.toLowerCase()} in the ${brand.name} catalogue.`
    : shopLead;
  const query = new URLSearchParams();
  if (category) query.set("category", category);
  if (isNewIn) query.set("filter", "new");
  const path = query.size ? `/shop?${query}` : "/shop";
  return { category, isNewIn, products: visible, title, lead, path, selectedCategory, filters };
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<Search> }): Promise<Metadata> {
  const view = shopView(await searchParams, await getCmsProducts(), await getShopFilters());
  return pageMetadata({
    path: "/shop",
    socialPath: view.path,
    title: "Shop Gifts & Crafts | Gift Heritage Nepal!",
    description: "Browse decorative arts, crafts, and gift sets by category, occasion, NPR price range, and stock availability.",
  });
}

/** The results depend on the query string, so they stream in behind Suspense
 * rather than holding up the whole route's prerender. */
async function Results({ searchParams }: { searchParams: Promise<Search> }) {
  const [search, products, filters] = await Promise.all([
    searchParams, getCmsProducts(), getShopFilters(),
  ]);
  const view = shopView(search, products, filters);
  const { category, isNewIn, products: visible, title, lead, path } = view;
  return (
    <>
      <JsonLd graph={pageGraph({
        path, name: title, description: lead, kind: "CollectionPage",
        mainEntity: itemList(path, visible.map((product) => ({ name: product.name, path: `/shop/${product.slug}` }))),
      })} />
      <PageHead
        label={isNewIn ? "( Just landed )" : "( Catalogue )"}
        title={title}
        lead={lead}
        aside={<span className={styles.count}>{visible.length} pieces</span>}
      />

      <div className={styles.filterBar}>
        <div className={styles.chips}>
          {[{ label: "All", value: "" }, ...filters].map((f) => {
            const href = f.value ? `/shop?category=${encodeURIComponent(f.value)}` : "/shop";
            const on = f.value === "" ? (!category && !isNewIn) : category === f.value;
            return (
              <Link
                key={f.label}
                href={href}
                prefetch
                className={`${styles.chip} ${on ? styles.chipOn : ""}`}
                aria-current={on ? "page" : undefined}
              >
                {f.label}
              </Link>
            );
          })}
          <Link
            href="/shop?filter=new"
            prefetch
            className={`${styles.chip} ${isNewIn ? styles.chipOn : ""}`}
            aria-current={isNewIn ? "page" : undefined}
          >
            New in
          </Link>
        </div>
        <span className={styles.count}>Free delivery over Rs 5,000</span>
      </div>

      {visible.length > 0 ? (
        <CatalogueGrid products={visible} />
      ) : (
        <p className={styles.empty}>
          {products.length === 0
            ? "The catalogue is being prepared. Please check back soon."
            : "No pieces match this view yet."}
        </p>
      )}
    </>
  );
}

function Fallback() {
  return <PageHead label="( Catalogue )" title="Shop" lead={shopLead} />;
}

export default function ShopPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <div className={styles.page}>
      <Suspense fallback={<Fallback />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
