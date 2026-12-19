import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/layout/PageHead";
import { CatalogueGrid } from "@/components/ui/CatalogueGrid";
import { allProducts, productCategorySlug, shopFilters } from "@/data/site";
import { brand, newArrivalShowcase } from "@/data/home";
import { pageMetadata } from "@/lib/seo-metadata";
import { itemList, JsonLd, pageGraph } from "@/lib/structured-data";
import styles from "../inner.module.css";

type Search = { category?: string | string[]; filter?: string | string[]; drop?: string | string[] };
const shopLead = "Explore hand-poured candles, aesthetic bowls, premium candle jars, cold-process soaps, warm lighting and heavyweight apparel.";
const giftLead = "Explore hand-poured candles, soaps, and selected aesthetic bowls and premium candle jars — considered for gifting and wrapped by hand in Bhaktapur.";

/** Metadata and ItemList use exactly the same filtered set as the visible
 * CatalogueGrid. Query views canonically belong to Shop, but share links can
 * still reopen the actual filter. */
function shopView(search: Search) {
  const one = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;
  const category = one(search.category) ?? "";
  const filter = one(search.filter);
  const drop = one(search.drop);
  const isGiftEdit = filter === "gift" || Boolean(drop);
  const selectedCategory = shopFilters.find((item) => item.value && item.value === category);
  let products = allProducts;
  if (category) products = products.filter((product) => productCategorySlug(product) === category);
  if (filter === "new") {
    const arrivalSlugs = new Set(newArrivalShowcase.map((product) => product.slug));
    products = products.filter((product) => arrivalSlugs.has(product.slug));
  }
  if (isGiftEdit) products = products.filter((product) => product.gift);

  const title = isGiftEdit ? "Gift edit" : "Shop";
  const lead = isGiftEdit ? giftLead : selectedCategory
    ? `Explore ${selectedCategory.label.toLowerCase()} in the ${brand.name} catalogue.`
    : shopLead;
  const query = new URLSearchParams();
  if (category) query.set("category", category);
  if (filter === "new") {
    query.set("filter", "new");
    if (isGiftEdit) query.set("drop", "gift");
  } else if (isGiftEdit) query.set("filter", "gift");
  const path = query.size ? `/shop?${query}` : "/shop";
  return { category, filter, drop, isGiftEdit, products, title, lead, path, selectedCategory };
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<Search> }): Promise<Metadata> {
  const view = shopView(await searchParams);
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
  const view = shopView(await searchParams);
  const { category, filter, drop, isGiftEdit, products, title, lead, path } = view;
  return (
    <>
      <JsonLd graph={pageGraph({
        path, name: title, description: lead, kind: "CollectionPage",
        mainEntity: itemList(path, products.map((product) => ({ name: product.name, path: `/shop/${product.slug}` }))),
      })} />
      <PageHead
        label={isGiftEdit ? "( Gifts, wrapped by hand )" : "( Catalogue )"}
        title={title}
        lead={lead}
        aside={<span className={styles.count}>{products.length} pieces</span>}
      />

      <div className={styles.filterBar}>
        <div className={styles.chips}>
          {shopFilters.map((f) => {
            const href = f.value ? `/shop?category=${f.value}` : "/shop";
            const on = (category || "") === f.value && (f.value !== "" || (!filter && !drop));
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
            className={`${styles.chip} ${isGiftEdit ? styles.chipOn : ""}`}
            aria-current={isGiftEdit ? "page" : undefined}
          >
            Gift edit
          </Link>
        </div>
        <span className={styles.count}>Free delivery over Rs 5,000</span>
      </div>

      <CatalogueGrid products={products} />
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
