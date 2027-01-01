import type { Product } from "@/data/home";
import { brand, hero } from "@/data/home";
import type { ProductDetail } from "@/data/site";
import { lowestUnitPrice } from "@/lib/variant-price";
import type { JournalArticle } from "@/lib/seo-content";
import { SITE_URL } from "@/lib/site-url";

type Node = Record<string, unknown>;
type Link = { name: string; path: string };
type PageKind = "WebPage" | "CollectionPage" | "AboutPage" | "ContactPage";

const home = new URL("/", SITE_URL).href;
const organizationId = `${home}#organization`;
const websiteId = `${home}#website`;

/** All schema URLs refer to the public origin, never to a localhost preview or
 * an upload's old Payload server URL. Query links use URLSearchParams upstream. */
export function publicUrl(path: string): string {
  return new URL(path, SITE_URL).href;
}

/** Escaping '<' prevents an editor-controlled title such as </script> from
 * terminating the JSON-LD element and injecting executable HTML. */
export function JsonLd({ graph }: { graph: Node[] }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c") }}
    />
  );
}

/** Breadcrumbs describe the real site hierarchy: Home -> section -> page.
 * No bogus /legal or /collections index is inserted in the trail. */
export function pageGraph({
  path, name, description, kind = "WebPage", parents = [], mainEntity, more = [],
}: {
  path: string;
  name: string;
  description?: string;
  kind?: PageKind;
  parents?: Link[];
  mainEntity?: Node | null;
  more?: Node[];
}): Node[] {
  const url = publicUrl(path);
  const crumbs = path === "/" ? [] : [{ name: "Home", path: "/" }, ...parents, { name, path }];
  const breadcrumb = crumbs.length < 2 ? null : {
    "@type": "BreadcrumbList",
    "@id": `${url}#breadcrumb`,
    itemListElement: crumbs.map(({ name: label, path: href }, index) => ({
      "@type": "ListItem", position: index + 1, name: label, item: publicUrl(href),
    })),
  };
  const page: Node = {
    "@type": kind,
    "@id": `${url}#webpage`,
    url,
    name,
    ...(description ? { description } : {}),
    inLanguage: "en",
    isPartOf: { "@id": websiteId },
    ...(breadcrumb ? { breadcrumb: { "@id": breadcrumb["@id"] } } : {}),
    ...(mainEntity ? { mainEntity: { "@id": mainEntity["@id"] } } : {}),
  };
  return [page, ...(breadcrumb ? [breadcrumb] : []), ...(mainEntity ? [mainEntity] : []), ...more];
}

/** A listing is a list of the links actually rendered on that page, not a
 * collection of Product entities (Google's Product markup is for detail pages). */
export function itemList(path: string, links: Link[]): Node | null {
  if (!links.length) return null;
  return {
    "@type": "ItemList",
    "@id": `${publicUrl(path)}#items`,
    numberOfItems: links.length,
    itemListElement: links.map(({ name, path: href }, index) => ({
      "@type": "ListItem", position: index + 1, name, url: publicUrl(href),
    })),
  };
}

export function homeGraph(): Node[] {
  const organization: Node = {
    "@type": "OnlineStore",
    "@id": organizationId,
    name: brand.name,
    legalName: brand.legal,
    url: home,
    // The served brand logo keeps a stable URL for structured data.
    logo: publicUrl("/brand/website-logo.svg"),
    email: brand.email,
    address: { "@type": "PostalAddress", addressLocality: brand.city, addressCountry: "NP" },
    sameAs: [brand.instagramUrl],
  };
  const website: Node = {
    "@type": "WebSite",
    "@id": websiteId,
    url: home,
    name: brand.name,
    publisher: { "@id": organizationId },
    inLanguage: "en",
  };
  // The hero no longer renders a supporting paragraph, so the WebPage
  // description reuses the homepage meta description from (site)/page.tsx.
  return pageGraph({
    path: "/",
    name: hero.title,
    description:
      "Buy gifts in Nepal online from Gift Heritage Nepal: handcrafted candles, gift sets, jars, bowls and souvenirs from Bhaktapur for every occasion.",
    more: [website, organization],
  });
}

/** Article dates are rendered from the same CMS record (or the checked-in
 * article's displayed day). An invalid date is omitted, never guessed. */
export function publicationDate(article: JournalArticle): string | undefined {
  if (article.publishedAt) {
    const date = new Date(article.publishedAt);
    if (!Number.isNaN(date.valueOf())) return date.toISOString();
  }
  const date = new Date(`${article.date} UTC`);
  return Number.isNaN(date.valueOf()) ? undefined : date.toISOString().slice(0, 10);
}

function photoUrl(src: string): string | undefined {
  // SVG placeholders are not product photos; malformed/protocol-relative URLs
  // are rejected. External object-storage URLs (Vercel Blob) are kept as-is.
  if (src.includes("\\") || !/\.(?:jpe?g|png|webp|avif)(?:\?|$)/i.test(src)) return undefined;
  if (/^https:\/\//i.test(src)) return src;
  if (src.startsWith("/") && !src.startsWith("//")) return publicUrl(src);
  return undefined;
}

export function productEntity(path: string, product: Product, detail: ProductDetail): Node {
  const url = publicUrl(path);
  const sku = detail.details.find((item) => item.label === "SKU")?.value;
  // Only the primary image is known to depict this exact item. Some checked-in
  // hover/gallery images show another piece in the range, not an alternate view.
  const photo = product.imagePending ? undefined : photoUrl(detail.gallery[0] ?? product.img);
  // Prices are the same numbers BuyPanel and checkout use. The headline offer is
  // the lowest chargeable price (the page reads "From Rs …" when sizes differ),
  // and each individually priced size gets its own variant offer. Zero/invalid
  // prices have no merchant Offer; stock is deliberately not inferred.
  const amount = /^Rs\s+((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)$/.exec(product.price.trim())?.[1];
  const basePrice = amount ? Number(amount.replaceAll(",", "")) : 0;
  const price = lowestUnitPrice(basePrice, detail.variants);
  const variantOffers = (detail.variants ?? []).flatMap((variant) => {
    const variantPrice = typeof variant.price === "number" && variant.price > 0
      ? variant.price
      : basePrice;
    return variantPrice > 0 ? [{ variant, variantPrice }] : [];
  });
  return {
    "@type": "Product",
    "@id": `${url}#product`,
    name: product.name,
    description: detail.description,
    url,
    category: product.category,
    ...(sku ? { sku } : {}),
    ...(photo ? { image: [photo] } : {}),
    ...(Number.isFinite(price) && price > 0 ? {
      offers: { "@type": "Offer", url, priceCurrency: "NPR", price },
    } : {}),
    ...(variantOffers.length > 0 ? {
      hasVariant: variantOffers.map(({ variant, variantPrice }) => ({
        "@type": "Product",
        name: `${product.name} — ${variant.name}`,
        url,
        offers: { "@type": "Offer", url, priceCurrency: "NPR", price: variantPrice },
      })),
    } : {}),
  };
}

export function articleEntity(path: string, article: JournalArticle): Node {
  const url = publicUrl(path);
  const image = photoUrl(article.img);
  const datePublished = publicationDate(article);
  return {
    "@type": "BlogPosting",
    "@id": `${url}#article`,
    mainEntityOfPage: { "@id": `${url}#webpage` },
    url,
    headline: article.title,
    description: article.excerpt,
    ...(image ? { image: [image] } : {}),
    ...(datePublished ? { datePublished } : {}),
    // The CMS has no attributed author; do not invent a person or a byline.
    publisher: { "@type": "Organization", "@id": organizationId, name: brand.name, url: home },
  };
}
