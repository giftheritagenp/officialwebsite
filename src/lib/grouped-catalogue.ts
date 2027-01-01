import config from "@payload-config";
import { getPayload } from "payload";
import { cache } from "react";
import type { SerializedEditorState } from "lexical";

import { formatPrice, type ProductDetail, type ProductMedia, type ProductVariant } from "@/data/site";
import { type Product } from "@/data/home";
import type { SeoValues } from "@/lib/seo-metadata";
import { cachedRead } from "@/lib/storefront-cache";

export type GroupKind = "collection" | "occasion";
export type ProductGroup = {
  id: string;
  slug: string;
  title: string;
  description: string;
  /** Cover image of the collection/occasion record, if one is uploaded. */
  image: string | null;
  products: Product[];
};

type Ref = number | string | { id: number | string; title?: string | null; slug?: string | null } | null;
type Media = {
  url?: string | null;
  mimeType?: string | null;
};
type CmsProduct = {
  title: string;
  sku: string;
  meta?: { slug?: string | null; excerpt?: string | null } | null;
  pricing?: { price?: number | null } | null;
  story?: {
    description?: unknown;
    gallery?: { image?: Media | number | string | null }[] | null;
  } | null;
  collections?: Ref[] | null;
  occasion?: Ref;
  variants?: { name: string; price?: number | null }[] | null;
  featuredBestSeller?: boolean | null;
};

export type ShopFilter = { label: string; value: string };

const PLACEHOLDER = "/images/product-placeholder.svg";

function isCmsProduct(value: unknown): value is CmsProduct {
  if (!value || typeof value !== "object") return false;
  const doc = value as Partial<CmsProduct>;
  return typeof doc.title === "string" && typeof doc.sku === "string" &&
    typeof doc.meta?.slug === "string" && typeof doc.pricing?.price === "number";
}

/** Fetch the entire public catalogue rather than silently dropping categories
 * or products after Payload's default page size. */
async function allPages<T>(read: (page: number) => Promise<{ docs: T[]; hasNextPage: boolean }>): Promise<T[]> {
  const docs: T[] = [];
  for (let page = 1; ; page += 1) {
    const result = await read(page);
    docs.push(...result.docs);
    if (!result.hasNextPage) return docs;
  }
}

function refId(ref: Ref | undefined): string | null {
  return ref == null ? null : String(typeof ref === "object" ? ref.id : ref);
}

function refTitle(ref: Ref | undefined): string {
  return ref && typeof ref === "object" ? ref.title ?? "" : "";
}

function refSlug(ref: Ref | undefined): string {
  return ref && typeof ref === "object" ? ref.slug ?? "" : "";
}

/**
 * Payload may store upload URLs with a server origin. Local file URLs
 * (`/api/media/file/...`) are made origin-relative so they work from every
 * host — localhost, preview deployments, production. URLs on external object
 * storage (Vercel Blob) are absolute and are returned untouched.
 */
function localMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) {
    try {
      const parsed = new URL(url);
      if (parsed.pathname.startsWith("/api/media/file/")) {
        return `${parsed.pathname}${parsed.search}`;
      }
      return url;
    } catch {
      return null;
    }
  }
  return url;
}

/** An upload URL usable on the storefront: a local path or an absolute
 * external-storage URL. Protocol-relative and malformed URLs are rejected. */
function storefrontMediaUrl(url: string | null | undefined): string | null {
  const src = localMediaUrl(url);
  if (!src) return null;
  if (src.startsWith("//") || src.includes("\\")) return null;
  if (src.startsWith("/") || /^https:\/\//i.test(src)) return src;
  return null;
}

/** Only Payload's original URL is a storefront source. Old records may
 * still have `sizes`, but those derivatives are deliberately never selected. */
function uploadedMedia(doc: CmsProduct): ProductMedia[] {
  return (doc.story?.gallery ?? []).flatMap(({ image }): ProductMedia[] => {
    if (!image || typeof image !== "object") return [];
    const src = storefrontMediaUrl(image.url);
    if (!src) return [];
    if (image.mimeType?.startsWith("video/")) return [{ type: "video" as const, src }];
    if (!image.mimeType || image.mimeType.startsWith("image/")) return [{ type: "image" as const, src }];
    return [];
  });
}

function photos(doc: CmsProduct): string[] {
  return uploadedMedia(doc).filter((item) => item.type === "image").map((item) => item.src);
}

/** Build a storefront card from a CMS product record. */
function cmsCard(doc: CmsProduct): Product | null {
  const slug = doc.meta?.slug?.trim();
  if (!slug || slug.includes("/")) return null;

  const images = photos(doc);
  const value = Number(doc.pricing?.price);
  const categorySlugs = (doc.collections ?? []).map(refSlug).filter(Boolean);
  return {
    slug,
    name: doc.title,
    category: refTitle(doc.collections?.[0]) || refTitle(doc.occasion) || "Gift",
    price: formatPrice(Number.isFinite(value) && value >= 0 ? value : 0),
    img: images[0] ?? PLACEHOLDER,
    imgHover: images[1] ?? images[0] ?? PLACEHOLDER,
    imagePending: images.length === 0,
    featured: Boolean(doc.featuredBestSeller),
    categorySlugs,
  };
}

async function fetchAllProducts(): Promise<CmsProduct[]> {
  const payload = await getPayload({ config });
  return allPages((page) => payload.find({
    collection: "products", page, limit: 100, depth: 1,
    sort: "-createdAt", overrideAccess: false,
  })) as unknown as Promise<CmsProduct[]>;
}

const readCmsProducts = cachedRead("products", async (): Promise<Product[]> => {
  const docs = await fetchAllProducts();
  return docs.map(cmsCard).filter((card): card is Product => card !== null);
});

/** Every catalogue product as storefront cards, newest first. */
export const getCmsProducts = cache(async (): Promise<Product[]> => {
  try {
    return await readCmsProducts();
  } catch (error) {
    console.warn("[cms] product catalogue fallback:", (error as Error).message);
    return [];
  }
});

/** Products flagged "Show in Bestsellers" in the admin, newest first. */
export const getFeaturedProducts = cache(async (): Promise<Product[]> => {
  const products = await getCmsProducts();
  return products.filter((product) => product.featured);
});

const readShopFilters = cachedRead("shop-filters", async (): Promise<ShopFilter[]> => {
  const payload = await getPayload({ config });
  const groups = await allPages((page) => payload.find({
    collection: "product-collections", page, limit: 100, depth: 0,
    sort: "createdAt", overrideAccess: false,
  }));
  return groups.map((group) => ({ label: group.title, value: group.slug }));
});

/** Shop filter chips: the live collection records plus the two standing views. */
export const getShopFilters = cache(async (): Promise<ShopFilter[]> => {
  try {
    return await readShopFilters();
  } catch (error) {
    console.warn("[cms] shop filter fallback:", (error as Error).message);
    return [];
  }
});

const readProductGroups = cachedRead("product-groups", async (kind: GroupKind): Promise<ProductGroup[]> => {
  const payload = await getPayload({ config });
  const [groupDocs, productDocs] = await Promise.all([
    kind === "collection"
      ? allPages((page) => payload.find({
          collection: "product-collections", page, limit: 100, depth: 1,
          sort: "createdAt", overrideAccess: false,
        }))
      : allPages((page) => payload.find({
          collection: "occasions", page, limit: 100, depth: 1,
          sort: "createdAt", overrideAccess: false,
        })),
    fetchAllProducts(),
  ]);

  const groups: ProductGroup[] = groupDocs.map((doc) => {
    const image = (doc as { image?: Media | number | string | null }).image;
    return {
      id: String(doc.id),
      slug: doc.slug,
      title: doc.title,
      description: doc.description ?? "",
      image: image && typeof image === "object" ? storefrontMediaUrl(image.url) : null,
      products: [],
    };
  });
  const byId = new Map(groups.map((group) => [group.id, group]));
  const seen = new Map(groups.map((group) => [group.id, new Set<string>()]));

  for (const doc of productDocs) {
    if (!isCmsProduct(doc)) continue;
    const card = cmsCard(doc);
    if (!card) continue;
    const ids = kind === "collection"
      ? (doc.collections ?? []).map(refId)
      : [refId(doc.occasion)];
    for (const id of ids) {
      if (!id || !byId.has(id) || seen.get(id)?.has(card.slug)) continue;
      const group = byId.get(id)!;
      seen.get(id)!.add(card.slug);
      // The section communicates membership; keep the card's own category
      // label just as it appears in Shop (a product can be in many edits).
      group.products.push(card);
    }
  }
  return groups;
});

/**
 * Live category/occasion records define the sections. Product relationships,
 * not manually curated slug lists, define the contents. An empty CMS category
 * stays visible with an empty state; without a database nothing renders.
 */
export const getProductGroups = cache(async (kind: GroupKind): Promise<ProductGroup[]> => {
  try {
    return await readProductGroups(kind);
  } catch (error) {
    console.warn("[cms] grouped catalogue fallback:", (error as Error).message);
    return [];
  }
});

export function lexicalText(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const node = value as { text?: unknown; type?: string; children?: unknown[]; root?: unknown };
  if (typeof node.text === "string") return node.text;
  if (node.root) return lexicalText(node.root);
  const children = node.children?.map(lexicalText).filter(Boolean) ?? [];
  return children.join(node.type === "root" ? "\n\n" : "");
}

/** Whether a rich-text node would show anything. The editor saves an untouched
 * field as one empty paragraph, which must not hide the product summary. */
function hasContent(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const node = value as { text?: unknown; type?: string; children?: unknown[] };
  if (typeof node.text === "string") return node.text.trim().length > 0;
  if (Array.isArray(node.children)) return node.children.some(hasContent);
  // Other leaves (images, separators and other blocks) are visible content.
  return node.type !== "linebreak";
}

function serializedContent(value: unknown): SerializedEditorState | undefined {
  if (!value || typeof value !== "object" || !("root" in value)) return undefined;
  return hasContent((value as { root?: unknown }).root)
    ? value as SerializedEditorState
    : undefined;
}

async function findProduct(slug: string) {
  const payload = await getPayload({ config });
  const result = await payload.find({
    collection: "products", where: { "meta.slug": { equals: slug } },
    limit: 1, depth: 1, overrideAccess: false,
  });
  return result.docs[0];
}

/** Size/variant rows from the CMS, keeping each variant's optional price.
 * Duplicate names and the "one size"/"default" placeholders are skipped, the
 * same way the size picker has always filtered them. */
function productVariants(doc: CmsProduct): ProductVariant[] {
  const seen = new Set<string>();
  const variants: ProductVariant[] = [];
  for (const variant of doc.variants ?? []) {
    const name = variant.name?.trim();
    if (!name || /^(default|one size)$/i.test(name) || seen.has(name)) continue;
    seen.add(name);
    const price = Number(variant.price);
    variants.push({
      name,
      price: variant.price != null && Number.isFinite(price) && price > 0 ? price : null,
    });
  }
  return variants;
}

/** Storefront card and detail page content for one product record. */
function productFromDoc(doc: unknown): { product: Product; detail: ProductDetail } | null {
  if (!isCmsProduct(doc)) return null;
  const product = cmsCard(doc);
  if (!product) return null;
  const images = photos(doc);
  const media = uploadedMedia(doc);
  const variants = productVariants(doc);
  const sizes = variants.map((variant) => variant.name);
  const description = lexicalText(doc.story?.description).trim() || doc.meta?.excerpt?.trim() ||
    "Please contact us for the latest details about this piece.";
  const details = [
    { label: "SKU", value: doc.sku },
    ...(refTitle(doc.collections?.[0]) ? [{ label: "Collection", value: refTitle(doc.collections?.[0]) }] : []),
    ...(refTitle(doc.occasion) ? [{ label: "Occasion", value: refTitle(doc.occasion) }] : []),
  ];
  return {
    product,
    detail: {
      description,
      descriptionContent: serializedContent(doc.story?.description),
      sizes,
      variants,
      gallery: images.length ? images : [PLACEHOLDER],
      media: media.length ? media : [{ type: "image", src: PLACEHOLDER }],
      details,
    },
  };
}

function isProductSlug(slug: string): boolean {
  return Boolean(slug) && !slug.includes("/");
}

/** Resolve one CMS product straight from the database. Checkout prices orders
 * with this, so it is deliberately never cached. */
export const getCmsOnlyProduct = cache(async (slug: string): Promise<{ product: Product; detail: ProductDetail } | null> => {
  if (!isProductSlug(slug)) return null;
  try {
    return productFromDoc(await findProduct(slug));
  } catch (error) {
    console.warn("[cms] product detail fallback:", (error as Error).message);
    return null;
  }
});

const readProductPage = cachedRead("product-page", async (slug: string) => {
  const doc = await findProduct(slug);
  const item = productFromDoc(doc);
  return item && { ...item, seo: (doc as { meta?: SeoValues | null }).meta ?? null };
});

/** A product page's content and SEO, cached. It throws when the CMS can't be
 * read, so an outage isn't cached as a missing product. */
export const getProductPage = cache(async (slug: string) =>
  isProductSlug(slug) ? readProductPage(slug) : null,
);
