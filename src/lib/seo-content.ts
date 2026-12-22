import config from "@payload-config";
import { getPayload, type JsonObject } from "payload";
import { cache } from "react";
import type { SerializedEditorState } from "lexical";

import { brand } from "@/data/home";
import { type Article } from "@/data/site";
import { uploadedImage, type SeoValues } from "@/lib/seo-metadata";
import { cachedRead } from "@/lib/storefront-cache";

const readDirectorySeo = cachedRead("directory-seo", async (kind: "collection" | "occasions"): Promise<SeoValues | null> => {
  const payload = await getPayload({ config });
  const result = await payload.findGlobal({
    slug: kind === "collection" ? "collection-page" : "occasions-page", depth: 1,
  });
  return result.meta ?? null;
});

export const getDirectorySeo = cache(async (kind: "collection" | "occasions"): Promise<SeoValues | null> => {
  try {
    return await readDirectorySeo(kind);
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

function toArticle(doc: JsonObject): JournalArticle | null {
  if (!doc.slug || doc.slug.includes("/") || doc.status !== "published") return null;
  const seo = doc.meta as SeoValues | undefined;
  const image = uploadedImage(seo?.featuredImage);
  return {
    slug: doc.slug,
    title: doc.title,
    category: doc.category?.trim() || "Journal",
    read: doc.readTime?.trim() || "",
    date: readableDate(doc.publishedAt || doc.createdAt, undefined),
    excerpt: seo?.excerpt?.trim() || seo?.metaDescription?.trim() ||
      bodyText(doc.body).slice(0, 155).trim() || `Read ${doc.title} in the ${brand.name} journal.`,
    img: image?.src || "/images/product-placeholder.svg",
    conceptImage: doc.conceptImage ?? false,
    richBody: doc.body as SerializedEditorState | undefined,
    seo,
    publishedAt: doc.publishedAt || doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

/* The list is cached without article bodies: it feeds the homepage, journal
 * index and sitemap, and one cache entry must stay under Next's 2 MB limit. */
const readJournalList = cachedRead("journal-list", async (): Promise<JournalArticle[]> => {
  const payload = await getPayload({ config });
  const articles: JournalArticle[] = [];
  for (let page = 1; ; page += 1) {
    // Server-only read of all statuses so the feed logic is explicit.
    // REST access still restricts anonymous readers to published records.
    const batch = await payload.find({
      collection: "blog-posts", page, limit: 100, depth: 1,
      sort: "-publishedAt", overrideAccess: true,
    });
    for (const doc of batch.docs) {
      const article = toArticle(doc);
      if (article) articles.push({ ...article, richBody: undefined });
    }
    if (!batch.hasNextPage) break;
  }
  return articles.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
});

const readJournalArticle = cachedRead("journal-article", async (slug: string): Promise<JournalArticle | null> => {
  const payload = await getPayload({ config });
  const result = await payload.find({
    collection: "blog-posts", limit: 1, depth: 1, overrideAccess: true,
    where: { and: [{ slug: { equals: slug } }, { status: { equals: "published" } }] },
  });
  return result.docs[0] ? toArticle(result.docs[0]) : null;
});

/** Journal entries are CMS posts only. A draft is simply not listed; nothing
 * checked-in is mixed into the feed. */
export const getJournalArticles = cache(async (): Promise<JournalArticle[]> => {
  try {
    return await readJournalList();
  } catch (error) {
    console.warn("[seo] journal fallback:", (error as Error).message);
    return [];
  }
});

/** One article with its body. It throws when the CMS can't be read, so an
 * outage isn't cached as a missing article. */
export const getJournalArticle = cache(async (slug: string): Promise<JournalArticle | null> => {
  if (!slug || slug.includes("/")) return null;
  return readJournalArticle(slug);
});
