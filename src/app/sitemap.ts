import type { MetadataRoute } from "next";
import { allProducts, articles, legalPages } from "@/data/site";
import { collectionPages, comingSoonPages } from "@/data/collection-pages";
import { SITE_URL } from "@/lib/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticRoutes = ["", "/shop", "/collection", "/occasions", "/journal", "/about", "/help", "/contact", "/bag"].map(
    (path) => ({
      url: `${SITE_URL}${path}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: path === "" ? 1 : 0.8,
    })
  );

  const categoryRoutes = [...collectionPages, ...comingSoonPages].map((collection) => ({
    url: `${SITE_URL}/collections/${collection.slug}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  const productRoutes = allProducts.map((p) => ({
    url: `${SITE_URL}/shop/${p.slug}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  const articleRoutes = articles.map((a) => ({
    url: `${SITE_URL}/journal/${a.slug}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  const legalRoutes = Object.keys(legalPages).map((slug) => ({
    url: `${SITE_URL}/legal/${slug}`,
    lastModified: now,
    changeFrequency: "yearly" as const,
    priority: 0.2,
  }));

  return [...staticRoutes, ...categoryRoutes, ...productRoutes, ...articleRoutes, ...legalRoutes];
}
