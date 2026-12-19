import config from "@payload-config";
import { getPayload } from "payload";
import { cache } from "react";
import type { SerializedEditorState } from "lexical";

import { brand } from "@/data/home";
import { articles, type Article } from "@/data/site";
import { uploadedImage, type SeoValues } from "@/lib/seo-metadata";

/** Missing/unseeded databases retain the checked-in storefront while a new
 * deployment is being prepared. Edits to an existing record win immediately. */
export const getProductSeo = cache(async (slug: string): Promise<SeoValues | null> => {
  if (!slug || slug.includes("/")) return null;
  try {
    const payload = await getPayload({ config });
    const result = await payload.find({
      collection: "products", where: { "meta.slug": { equals: slug } },
      limit: 1, depth: 1, overrideAccess: false,
    });
    return result.docs[0]?.meta ?? null;
  } catch (error) {
    console.warn("[seo] product fallback:", (error as Error).message);
    return null;
  }
});

export const getDirectorySeo = cache(async (kind: "collection" | "occasions"): Promise<SeoValues | null> => {
  try {
    const payload = await getPayload({ config });
    const result = await payload.findGlobal({
      slug: kind === "collection" ? "collection-page" : "occasions-page", depth: 1,
    });
    return result.meta ?? null;
  } catch (error) {
    console.warn("[seo] directory fallback:", (error as Error).message);
    return null;
  }
});

export type JournalArticle = Omit<Article, "body"> & {
  body?: Article["body"];
  richBody?: SerializedEditorState;
  seo?: SeoValues | null;
  publishedAt?: string;
  updatedAt?: string;
};

function readableDate(value: string | null | undefined, fallback: string | undefined): string {
  if (!value) return fallback ?? "";
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? fallback ?? "" : date.toLocaleDateString("en-GB", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  });
}

function bodyText(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const node = value as { text?: unknown; children?: unknown[]; root?: unknown };
  if (typeof node.text === "string") return node.text;
  return node.root ? bodyText(node.root) : (node.children ?? []).map(bodyText).filter(Boolean).join(" ");
}

/** A draft suppresses the checked-in fallback of the same slug (the owner can
 * unpublish a seeded story). New CMS posts appear alongside original entries;
 * saved title, excerpt, body, featured image and SEO all take precedence. */
export const getJournalArticles = cache(async (): Promise<JournalArticle[]> => {
  try {
    const payload = await getPayload({ config });
    const records = [];
    for (let page = 1; ; page += 1) {
      // Server-only read of all statuses so a draft can hide an old static post.
      // REST access still restricts anonymous readers to published records.
      const batch = await payload.find({
        collection: "blog-posts", page, limit: 100, depth: 1,
        sort: "-publishedAt", overrideAccess: true,
      });
      records.push(...batch.docs);
      if (!batch.hasNextPage) break;
    }

    const bySlug = new Map<string, JournalArticle>(articles.map((article) => [article.slug, article]));
    for (const doc of records) {
      if (!doc.slug || doc.slug.includes("/")) continue;
      if (doc.status !== "published") {
        bySlug.delete(doc.slug);
        continue;
      }
      const fallback = bySlug.get(doc.slug);
      const seo = doc.meta as SeoValues | undefined;
      const image = uploadedImage(seo?.featuredImage);
      bySlug.set(doc.slug, {
        slug: doc.slug,
        title: doc.title,
        category: doc.category?.trim() || fallback?.category || "Journal",
        read: doc.readTime?.trim() || fallback?.read || "",
        date: readableDate(doc.publishedAt || doc.createdAt, fallback?.date),
        excerpt: seo?.excerpt?.trim() || seo?.metaDescription?.trim() || fallback?.excerpt ||
          bodyText(doc.body).slice(0, 155).trim() || `Read ${doc.title} in the ${brand.name} journal.`,
        img: image?.src || fallback?.img || "/images/product-placeholder.svg",
        conceptImage: doc.conceptImage ?? fallback?.conceptImage ?? false,
        body: fallback?.body,
        richBody: doc.body as SerializedEditorState | undefined,
        seo,
        publishedAt: doc.publishedAt || doc.createdAt,
        updatedAt: doc.updatedAt,
      });
    }
    return [...bySlug.values()].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  } catch (error) {
    console.warn("[seo] journal fallback:", (error as Error).message);
    return articles;
  }
});

export const getJournalArticle = cache(async (slug: string): Promise<JournalArticle | null> => {
  if (!slug || slug.includes("/")) return null;
  return (await getJournalArticles()).find((article) => article.slug === slug) ?? null;
});
