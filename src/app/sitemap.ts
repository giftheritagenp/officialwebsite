import type { MetadataRoute } from "next";
import config from "@payload-config";
import { getPayload } from "payload";

import { legalPages } from "@/data/site";
import { getProductGroups } from "@/lib/grouped-catalogue";
import { getDirectorySeo, getJournalArticles } from "@/lib/seo-content";
import { canonicalUrl, type SeoValues } from "@/lib/seo-metadata";
import { SITE_URL } from "@/lib/site-url";

function indexable(seo: SeoValues | null | undefined, path: string): boolean {
  return !seo?.noIndex && canonicalUrl(seo?.canonicalUrl, path) === new URL(path, SITE_URL).href;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const [journal, collectionSeo, occasionsSeo, categories, occasions] = await Promise.all([
    getJournalArticles(), getDirectorySeo("collection"), getDirectorySeo("occasions"),
    getProductGroups("collection"), getProductGroups("occasion"),
  ]);

  const staticRoutes = ["", "/shop", "/collection", "/occasions", "/journal", "/about", "/help", "/contact"]
    .filter((path) => path !== "/collection" || indexable(collectionSeo, path))
    .filter((path) => path !== "/occasions" || indexable(occasionsSeo, path))
    .map((path) => ({
      url: new URL(path || "/", SITE_URL).href,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: path === "" ? 1 : 0.8,
    }));

  // Categories and occasions with products are pages of their own.
  const groupRoutes = [
    { view: "/collection?category=", seo: collectionSeo, groups: categories },
    { view: "/occasions?occasion=", seo: occasionsSeo, groups: occasions },
  ].flatMap(({ view, seo, groups }) => groups
    .filter((group) => !seo?.noIndex && group.products.length > 0)
    .map((group) => ({
      url: new URL(`${view}${encodeURIComponent(group.slug)}`, SITE_URL).href,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })));

  // Products come from the CMS catalogue. An editor's noindex or external
  // canonical removes that URL from the sitemap.
  const products = new Map<string, { seo?: SeoValues | null; updatedAt?: string }>();
  try {
    const payload = await getPayload({ config });
    for (let page = 1; ; page += 1) {
      const batch = await payload.find({
        collection: "products", page, limit: 100, depth: 0,
        overrideAccess: false,
      });
      for (const doc of batch.docs) {
        const slug = doc.meta?.slug?.trim();
        if (slug && !slug.includes("/")) {
          products.set(slug, { seo: doc.meta, updatedAt: doc.updatedAt });
        }
      }
      if (!batch.hasNextPage) break;
    }
  } catch (error) {
    console.warn("[seo] sitemap product fallback:", (error as Error).message);
  }
  const productRoutes = [...products.entries()]
    .filter(([slug, { seo }]) => indexable(seo, `/shop/${slug}`))
    .map(([slug, { updatedAt }]) => ({
      url: `${SITE_URL}/shop/${slug}`,
      lastModified: updatedAt ? new Date(updatedAt) : now,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    }));

  const articleRoutes = journal
    .filter((article) => indexable(article.seo, `/journal/${article.slug}`))
    .map((article) => ({
      url: `${SITE_URL}/journal/${article.slug}`,
      lastModified: article.updatedAt ? new Date(article.updatedAt) : now,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    }));

  const legalRoutes = Object.keys(legalPages).map((slug) => ({
    url: `${SITE_URL}/legal/${slug}`,
    lastModified: now,
    changeFrequency: "yearly" as const,
    priority: 0.2,
  }));

  return [...staticRoutes, ...groupRoutes, ...productRoutes, ...articleRoutes, ...legalRoutes];
}
