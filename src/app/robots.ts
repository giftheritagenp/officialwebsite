import type { MetadataRoute } from "next";
import { SITE_HOST, SITE_URL } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    // The root allow keeps public pages and /llms.txt crawlable. Uploaded SEO
    // images live under /api/media/file/; allow them while blocking other APIs.
    rules: [{ userAgent: "*", allow: ["/", "/api/media/file/"], disallow: ["/api/", "/bag"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    // Yandex `Host:` takes a bare hostname (no scheme, no `www.`).
    host: SITE_HOST,
  };
}
