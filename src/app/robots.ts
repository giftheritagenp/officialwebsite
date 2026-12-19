import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    // Uploaded SEO images live under /api/media/file/...; let crawlers fetch
    // them while keeping the rest of the API out of the index.
    rules: [{ userAgent: "*", allow: ["/", "/api/media/file/"], disallow: ["/api/", "/bag"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
