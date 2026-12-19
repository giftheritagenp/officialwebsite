import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Hero } from "@/components/sections/Hero";
import { CatalogueGrid } from "@/components/ui/CatalogueGrid";
import { collectionPages } from "@/data/collection-pages";
import { brand } from "@/data/home";
import { allProducts, productCategorySlug } from "@/data/site";
import { pageMetadata } from "@/lib/seo-metadata";
import { itemList, JsonLd, pageGraph } from "@/lib/structured-data";
import styles from "../collections.module.css";

/** Only the three finished editorial collections use this template. Lights
 * and Apparel have separate Coming Soon routes; unknown paths are real 404s. */
export const dynamicParams = false;

export function generateStaticParams() {
  return collectionPages.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const collection = collectionPages.find((item) => item.slug === slug);
  if (!collection) return { title: `Not found — ${brand.name}`, robots: { index: false } };

  return pageMetadata({
    path: `/collections/${collection.slug}`,
    title: `${collection.title} — ${brand.name}`,
    description: collection.description,
    // Illustrative concepts do not depict a confirmed item. Use the branded
    // share artwork until a representative actual category photo exists.
    image: collection.conceptImage ? null : collection.image,
  });
}

export default async function CollectionCategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const collection = collectionPages.find((item) => item.slug === slug);
  if (!collection) notFound();

  const products = allProducts.filter(
    (product) => productCategorySlug(product) === collection.categorySlug
  );

  const path = `/collections/${collection.slug}`;
  return (
    <>
      <JsonLd graph={pageGraph({
        path, name: collection.title, description: collection.introduction,
        kind: "CollectionPage", parents: [{ name: "Collection", path: "/collection" }],
        mainEntity: itemList(path, products.map((product) => ({ name: product.name, path: `/shop/${product.slug}` }))),
      })} />
      <Hero
        content={collection.hero}
        image={collection.image}
        conceptImage={collection.conceptImage}
        primaryHref="#products"
        secondaryHref="/collection"
        sectionLabel={`${collection.title} collection hero`}
        layout="collection"
      />

      <section id="products" className={styles.products} aria-labelledby="collection-products-heading">
        <div className={`wrap ${styles.intro}`}>
          <p className={`label-mono ${styles.eyebrow}`}>( The collection )</p>
          <div className={styles.headRow}>
            <h2 id="collection-products-heading" className={`mona h2 ${styles.title}`}>
              The {collection.title} edit
            </h2>
            <span className={styles.count}>
              {products.length} {products.length === 1 ? "piece" : "pieces"}
            </span>
          </div>
          <p className={styles.lead}>{collection.introduction}</p>
          {collection.conceptImage && (
            <p className={styles.note}>
              Images are illustrative concepts, not photos of the exact items. Appearance,
              materials and availability may differ. Please{" "}
              <Link href="/help#contact">confirm the current details before ordering</Link>.
            </p>
          )}
        </div>

        <CatalogueGrid products={products} />

        <div className="wrap">
          <Link className={styles.back} href="/collection">
            ← Explore all collections
          </Link>
        </div>
      </section>
    </>
  );
}
