import type { Metadata } from "next";
import { RichText } from "@payloadcms/richtext-lexical/react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/layout/PageHead";
import { BuyPanel } from "@/components/ui/BuyPanel";
import { ProductCard } from "@/components/ui/ProductCard";
import { brand } from "@/data/home";
import { getCmsOnlyProduct, getCmsProducts } from "@/lib/grouped-catalogue";
import { blogContentConverters } from "@/components/blog/BlogContentBlocks";
import { getProductSeo } from "@/lib/seo-content";
import { pageMetadata } from "@/lib/seo-metadata";
import { JsonLd, pageGraph, productEntity } from "@/lib/structured-data";
import styles from "../../inner.module.css";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = await getCmsOnlyProduct(slug);
  if (!item) return { title: `Not found — ${brand.name}`, robots: { index: false } };
  const { product } = item;
  return pageMetadata({
    seo: await getProductSeo(slug),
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
  const item = await getCmsOnlyProduct(slug);
  if (!item) notFound();
  const { product, detail } = item;

  const media = detail.media ?? detail.gallery.map((src) => ({ type: "image" as const, src }));
  const seo = await getProductSeo(slug);
  const excerpt = seo?.excerpt?.trim();
  const showExcerpt = excerpt && !detail.description.includes(excerpt.replace(/\.$/, ""));
  const sku = detail.details.find((item) => item.label === "SKU")?.value;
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
            <div key={`${item.type}-${item.src}-${i}`} className={styles.shot}
              data-original={item.src.startsWith("/api/media/file/") ? "true" : undefined}>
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
          <span className={styles.price}>{product.price}</span>
          {showExcerpt && <p className={styles.copy}>{excerpt}</p>}
          {detail.descriptionContent ? (
            <div className={`${styles.copy} ${styles.productDescription}`}>
              <RichText data={detail.descriptionContent} converters={blogContentConverters} disableContainer />
            </div>
          ) : (
            <p className={styles.copy}>{detail.description}</p>
          )}

          <BuyPanel product={product} sizes={detail.sizes} />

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
