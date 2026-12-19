import config from "@payload-config";
import { getPayload } from "payload";
import { cache } from "react";
import type { SerializedEditorState } from "lexical";

import { categories, type Product } from "@/data/home";
import { occasions as fallbackOccasions } from "@/data/occasions";
import { allProducts, formatPrice, getProduct, productCategorySlug, type ProductDetail, type ProductMedia } from "@/data/site";

export type GroupKind = "collection" | "occasion";
export type ProductGroup = {
  id: string;
  slug: string;
  title: string;
  description: string;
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
  variants?: { name: string }[] | null;
  featuredBestSeller?: boolean | null;
};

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
  if (ref == null) return null;
  return String(typeof ref === "object" ? ref.id : ref);
}

function refTitle(ref: Ref | undefined): string {
  return ref && typeof ref === "object" ? ref.title ?? "" : "";
}

/** Payload may store media URLs with a server origin; cards always load them
 * from this storefront's own origin (also in preview deployments). */
function localMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return url.replace(/^https?:\/\/[^/]+/, "");
}

/** Only Payload's original URL is a storefront source. Old records may
 * still have `sizes`, but those derivatives are deliberately never selected. */
function uploadedMedia(doc: CmsProduct): ProductMedia[] {
  return (doc.story?.gallery ?? []).flatMap(({ image }): ProductMedia[] => {
    if (!image || typeof image !== "object") return [];
    const src = localMediaUrl(image.url);
    if (!src || !src.startsWith("/") || src.startsWith("//") || src.includes("\\")) return [];
    if (image.mimeType?.startsWith("video/")) return [{ type: "video" as const, src }];
    if (!image.mimeType || image.mimeType.startsWith("image/")) return [{ type: "image" as const, src }];
    return [];
  });
}

function photos(doc: CmsProduct): string[] {
  return uploadedMedia(doc).filter((item) => item.type === "image").map((item) => item.src);
}

function cmsCard(doc: CmsProduct): Product | null {
  const slug = doc.meta?.slug?.trim();
  if (!slug || slug.includes("/")) return null;

  // Existing Shop products keep their established names, imagery and prices.
  // The CMS controls their *membership* here; CMS-only additions use the
  // record's own card data and can still open a product page and be ordered.
  const existing = getProduct(slug);
  if (existing) return existing;

  const images = photos(doc);
  const value = Number(doc.pricing?.price);
  return {
    slug,
    name: doc.title,
    category: refTitle(doc.collections?.[0]) || refTitle(doc.occasion) || "Gift",
    price: formatPrice(Number.isFinite(value) && value >= 0 ? value : 0),
    img: images[0] ?? PLACEHOLDER,
    imgHover: images[1] ?? images[0] ?? PLACEHOLDER,
    imagePending: images.length === 0,
    featured: Boolean(doc.featuredBestSeller),
  };
}

function staticGroups(kind: GroupKind): ProductGroup[] {
  if (kind === "collection") {
    return categories.map((category) => ({
      id: category.slug,
      slug: category.slug,
      title: category.title,
      description: category.desc,
      products: allProducts.filter((product) => productCategorySlug(product) === category.slug),
    }));
  }
  return fallbackOccasions.map((occasion) => {
    const slugs = new Set(occasion.productSlugs);
    return {
      id: occasion.slug,
      slug: occasion.slug,
      title: occasion.title,
      description: occasion.description,
      products: allProducts.filter((product) => slugs.has(product.slug)),
    };
  });
}

/** Live category/occasion records define the sections. Product relationships,
 * not the Shop's static filters or a manually curated slug list, define the
 * contents. An empty CMS category stays visible with an empty state. */
export const getProductGroups = cache(async (kind: GroupKind): Promise<ProductGroup[]> => {
  try {
    const payload = await getPayload({ config });
    const [groupDocs, productDocs] = await Promise.all([
      kind === "collection"
        ? allPages((page) => payload.find({
            collection: "product-collections", page, limit: 100, depth: 0,
            sort: "createdAt", overrideAccess: false,
          }))
        : allPages((page) => payload.find({
            collection: "occasions", page, limit: 100, depth: 0,
            sort: "createdAt", overrideAccess: false,
          })),
      allPages((page) => payload.find({
        collection: "products", page, limit: 100, depth: 1,
        sort: "createdAt", overrideAccess: false,
      })),
    ]);

    const groups: ProductGroup[] = groupDocs.map((doc) => ({
      id: String(doc.id),
      slug: doc.slug,
      title: doc.title,
      description: doc.description ?? "",
      products: [],
    }));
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
  } catch (error) {
    console.warn("[cms] grouped catalogue fallback:", (error as Error).message);
    return staticGroups(kind);
  }
});

function lexicalText(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const node = value as { text?: unknown; type?: string; children?: unknown[]; root?: unknown };
  if (typeof node.text === "string") return node.text;
  if (node.root) return lexicalText(node.root);
  const children = node.children?.map(lexicalText).filter(Boolean) ?? [];
  return children.join(node.type === "root" ? "\n\n" : "");
}

function serializedContent(value: unknown): SerializedEditorState | undefined {
  if (!value || typeof value !== "object" || !("root" in value)) return undefined;
  const root = (value as { root?: { children?: unknown[] } }).root;
  return Array.isArray(root?.children) && root.children.length
    ? value as SerializedEditorState
    : undefined;
}

/** CMS-only products need a working destination for their cards. Existing
 * checked-in Shop products retain their established detail pages. */
export const getCmsOnlyProduct = cache(async (slug: string): Promise<{ product: Product; detail: ProductDetail } | null> => {
  if (getProduct(slug) || !slug || slug.includes("/")) return null;
  try {
    const payload = await getPayload({ config });
    const result = await payload.find({
      collection: "products", where: { "meta.slug": { equals: slug } },
      limit: 1, depth: 1, overrideAccess: false,
    });
    const doc = result.docs[0];
    if (!isCmsProduct(doc)) return null;
    const product = cmsCard(doc);
    if (!product) return null;
    const images = photos(doc);
    const media = uploadedMedia(doc);
    const sizes = [...new Set((doc.variants ?? [])
      .map((variant) => variant.name.trim())
      .filter((name) => name && !/^(default|one size)$/i.test(name)))];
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
        gallery: images.length ? images : [PLACEHOLDER],
        media: media.length ? media : [{ type: "image", src: PLACEHOLDER }],
        details,
      },
    };
  } catch (error) {
    console.warn("[cms] product detail fallback:", (error as Error).message);
    return null;
  }
});

/** Read the CMS story and uploaded video overrides for a checked-in product. */
export const getProductCmsContent = cache(async (slug: string): Promise<{
  description: string;
  descriptionContent?: SerializedEditorState;
  videos: ProductMedia[];
} | null> => {
  if (!slug || slug.includes("/")) return null;
  try {
    const payload = await getPayload({ config });
    const result = await payload.find({
      collection: "products", where: { "meta.slug": { equals: slug } },
      limit: 1, depth: 1, overrideAccess: false,
    });
    const doc = result.docs[0];
    if (!isCmsProduct(doc)) return null;
    return {
      description: lexicalText(doc.story?.description).trim(),
      descriptionContent: serializedContent(doc.story?.description),
      videos: uploadedMedia(doc).filter((item) => item.type === "video"),
    };
  } catch (error) {
    console.warn("[cms] product content fallback:", (error as Error).message);
    return null;
  }
});
