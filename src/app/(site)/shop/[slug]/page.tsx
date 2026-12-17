import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/layout/PageHead";
import { BuyPanel } from "@/components/ui/BuyPanel";
import { ProductCard } from "@/components/ui/ProductCard";
import { allProducts, getProduct, getProductDetail } from "@/data/site";
import { brand } from "@/data/home";
import styles from "../../inner.module.css";

export function generateStaticParams() {
  return allProducts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) return { title: `Not found — ${brand.name}` };
  return {
    title: `${product.name} — ${brand.name}`,
    description: `${product.name}, ${product.category.toLowerCase()}, ${product.price}. Handmade in Kathmandu, gift-wrapped by hand.`,
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) notFound();

  const detail = getProductDetail(product);
  const related = allProducts.filter((p) => p.slug !== product.slug).slice(0, 4);

  return (
    <div className={styles.page}>
      <div className={styles.product}>
        <div className={styles.gallery}>
          {detail.gallery.map((src, i) => (
            <div key={src} className={styles.shot}>
              <Image
                src={src}
                alt={i === 0 ? product.name : `${product.name} worn`}
                fill
                sizes="(max-width: 809px) 100vw, 60vw"
                priority={i === 0}
              />
            </div>
          ))}
        </div>

        <div className={styles.panel}>
          <p className={styles.label}>
            {product.category} — {detail.details[5].value}
          </p>
          <h1 className={styles.productName}>{product.name}</h1>
          <span className={styles.price}>{product.price}</span>
          <p className={styles.copy}>{detail.description}</p>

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
            <Link href="/help#sizing" style={{ textDecoration: "underline" }}>
              Size guide
            </Link>
          </p>
        </div>
      </div>

      <section className={styles.section}>
        <PageHead label="( More from the batch )" title="You might also like" level={2} size="section" />
        <div className={styles.grid}>
          {related.map((p) => (
            <ProductCard key={p.slug} product={p} />
          ))}
        </div>
      </section>
    </div>
  );
}
