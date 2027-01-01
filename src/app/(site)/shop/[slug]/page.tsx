import type { Metadata } from "next";
import { RichText } from "@payloadcms/richtext-lexical/react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/layout/PageHead";
import { BuyPanel } from "@/components/ui/BuyPanel";
import { ProductCard } from "@/components/ui/ProductCard";
import { brand } from "@/data/home";
import { formatPrice, parsePrice } from "@/data/site";
import { unitPriceRange } from "@/lib/variant-price";
import { getCmsProducts, getProductPage, lexicalText } from "@/lib/grouped-catalogue";
import { blogContentConverters } from "@/components/blog/BlogContentBlocks";
import { pageMetadata } from "@/lib/seo-metadata";
import { JsonLd, pageGraph, productEntity } from "@/lib/structured-data";
import styles from "../../inner.module.css";

/** Prerender every product, so pages come from the CDN and links to them are
 * prefetched. Products added later are rendered on their first visit. */
export async function generateStaticParams() {
  return (await getCmsProducts()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = await getProductPage(slug);
  if (!item) return { title: `Not found — ${brand.name}`, robots: { index: false } };
  const { product, seo } = item;
  return pageMetadata({
    seo,
    path: `/shop/${slug}`,
    title: `${product.name} — ${brand.name}`,
    description: `${product.name}, ${product.category.toLowerCase()}, ${product.price}. Gift-wrapped by hand, ready to give.`,
    image: product.imagePending ? null : product.img,
  });
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = await getProductPage(slug);
  if (!item) notFound();
  const { product, detail, seo } = item;

  const media = detail.media ?? detail.gallery.map((src) => ({ type: "image" as const, src }));
  const excerpt = seo?.excerpt?.trim();
  // Compare with the story's own words. Without a story, the paragraph below is
  // already the summary; a wordless one (only images, say) still needs it.
  const showExcerpt = excerpt && detail.descriptionContent &&
    !lexicalText(detail.descriptionContent).includes(excerpt.replace(/\.$/, ""));
  const sku = detail.details.find((item) => item.label === "SKU")?.value;
  // A product whose sizes are priced individually reads "From Rs …"; the exact
  // amount appears as soon as a size is chosen.
  const basePrice = parsePrice(product.price);
  const { lowest: lowestPrice, highest: highestPrice } = unitPriceRange(basePrice, detail.variants);
  const fromPrice = lowestPrice > 0 && highestPrice > lowestPrice;
  const related = (await getCmsProducts()).filter((p) => p.slug !== product.slug).slice(0, 4);
  const path = `/shop/${slug}`;

  return (
    <div className={styles.page}>
      <JsonLd graph={pageGraph({
        path, name: product.name, description: detail.description,
        parents: [{ name: "Shop", path: "/shop" }],
        mainEntity: productEntity(path, product, detail),
      })} />
      <div className={styles.product}>
        <div className={styles.gallery}>
          {media.map((item, i) => (
            <div key={`${item.type}-${item.src}-${i}`} className={styles.shot}>
              {item.type === "video" ? (
                <video
                  className={styles.productVideo}
                  src={item.src}
                  aria-label={`${product.name} — product video`}
                  controls
                  playsInline
                  preload="metadata"
                />
              ) : (
                <Image
                  src={item.src}
                  alt={product.imagePending
                    ? `Photo coming soon for ${product.name}`
                    : i === 0 ? product.name : `${product.name} — alternate view`}
                  fill
                  sizes="(max-width: 809px) 100vw, 60vw"
                  priority={i === 0}
                />
              )}
            </div>
          ))}
        </div>

        <div className={styles.panel}>
          <p className={styles.label}>
            {product.category} — {sku}
          </p>
          <h1 className={styles.productName}>{product.name}</h1>
          <span className={styles.price}>
            {fromPrice ? `From ${formatPrice(lowestPrice)}` : product.price}
          </span>
          {showExcerpt && <p className={styles.copy}>{excerpt}</p>}
          {detail.descriptionContent ? (
            <div className={`${styles.copy} ${styles.productDescription}`}>
              <RichText data={detail.descriptionContent} converters={blogContentConverters} disableContainer />
            </div>
          ) : (
            <p className={styles.copy}>{detail.description}</p>
          )}

          <BuyPanel product={product} sizes={detail.sizes} variants={detail.variants} />

          <dl className={styles.specs}>
            {detail.details.map((d) => (
              <div key={d.label} className={styles.specRow}>
                <dt>{d.label}</dt>
                <dd>{d.value}</dd>
              </div>
            ))}
          </dl>

          <p className={styles.note}>
            Free Kathmandu Valley delivery over Rs 5,000 · 7-day returns ·{" "}
            <Link href="/help#shipping" style={{ textDecoration: "underline" }}>
              Shipping details
            </Link>
          </p>
        </div>
      </div>

      {related.length > 0 && (
        <section className={styles.section}>
          <PageHead label="( More from the batch )" title="You might also like" level={2} size="section" />
          <div className={styles.grid}>
            {related.map((p) => (
              <ProductCard key={p.slug} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
