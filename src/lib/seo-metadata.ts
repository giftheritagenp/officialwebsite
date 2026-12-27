import type { Metadata } from "next";

import { brand } from "@/data/home";
import { SITE_URL } from "@/lib/site-url";

export type SeoValues = {
  metaTitle?: string | null;
  metaDescription?: string | null;
  excerpt?: string | null;
  metaKeywords?: string | null;
  canonicalUrl?: string | null;
  featuredImage?: unknown;
  noIndex?: boolean | null;
  noFollow?: boolean | null;
  socialTitle?: string | null;
  socialDescription?: string | null;
};

type UploadedImage = {
  url?: string | null;
  alt?: string | null;
  mimeType?: string | null;
};

/** Payload uploads may carry a server origin that is not the public URL of a
 * preview/production site. Local file URLs are made origin-relative; external
 * object-storage URLs (Vercel Blob) are absolute and served as-is. */
export function uploadedImage(value: unknown): { src: string; alt: string } | null {
  if (!value || typeof value !== "object") return null;
  const media = value as UploadedImage;
  if (media.mimeType && !media.mimeType.startsWith("image/")) return null;
  if (!media.url) return null;
  const alt = media.alt?.trim() || "";
  if (/^https?:\/\//i.test(media.url)) {
    try {
      const parsed = new URL(media.url);
      if (parsed.pathname.startsWith("/api/media/file/")) {
        return { src: `${parsed.pathname}${parsed.search}`, alt };
      }
      return { src: media.url, alt };
    } catch {
      return null;
    }
  }
  const local = media.url;
  if (!local.startsWith("/") || local.startsWith("//") || local.includes("\\")) return null;
  return { src: local, alt };
}

function text(value: string | null | undefined): string | null {
  return value?.trim() || null;
}

const siteUrl = new URL(SITE_URL);
const siteHost = siteUrl.hostname.toLowerCase();
/** The `www.` alias of the canonical host; CMS data may still name it. */
const aliasHost = siteHost.startsWith("www.") ? null : `www.${siteHost}`;

/** An editor's saved canonical may still name the `www.` alias (or `http://`)
 * from before the canonical origin was fixed. URLs on this site are rewritten
 * to the canonical origin, so existing CMS entries and any future one behave
 * the same as the generated canonicals. */
function normalizeCanonicalUrl(url: URL): string {
  const host = url.hostname.toLowerCase();
  if (host === siteHost || host === aliasHost) {
    url.protocol = "https:";
    url.host = siteUrl.host;
    url.search = "";
    url.hash = "";
    url.pathname = url.pathname.replace(/\/+$/, "") || "/";
  }
  return url.href;
}

/** Invalid legacy data never produces a broken canonical, even if it bypassed
 * Payload's form validation. The canonical is always present for these pages. */
export function canonicalUrl(value: string | null | undefined, path: string): string {
  const candidate = text(value);
  if (candidate) {
    try {
      const url = new URL(candidate);
      if (["http:", "https:"].includes(url.protocol) && !url.username && !url.password && !url.search && !url.hash) {
        return normalizeCanonicalUrl(url);
      }
    } catch { /* use the public path */ }
  }
  return new URL(path, SITE_URL).href;
}

export function pageMetadata({
  seo, path, title, description, image, type = "website", socialPath, publishedTime,
}: {
  seo?: SeoValues | null;
  path: string;
  title: string;
  description: string;
  image?: string | null;
  type?: "website" | "article";
  /** Faceted listings canonicalize to their parent, but their shared URL
   * should reopen the particular visible selection. */
  socialPath?: string;
  publishedTime?: string;
}): Metadata {
  const pageTitle = text(seo?.metaTitle) ?? title;
  const pageDescription = text(seo?.metaDescription) ?? text(seo?.excerpt) ?? description;
  const socialTitle = text(seo?.socialTitle) ?? pageTitle;
  const socialDescription = text(seo?.socialDescription) ?? pageDescription;
  const media = uploadedImage(seo?.featuredImage);
  // The branded fallback is a public copy of the site's default OG artwork.
  // A page with no uploaded photo should still have a shareable image.
  const src = media?.src ?? image ?? "/images/og-default.png";
  const images = [{ url: new URL(src, SITE_URL).href, alt: media?.alt || pageTitle }];
  const keywords = [...new Set((seo?.metaKeywords ?? "").split(",").map((word) => word.trim()).filter(Boolean))];
  const canonical = canonicalUrl(seo?.canonicalUrl, path);

  return {
    title: pageTitle,
    description: pageDescription,
    keywords, // [] clears the inherited generic keywords when no page terms are provided.
    alternates: { canonical },
    robots: { index: !seo?.noIndex, follow: !seo?.noFollow },
    openGraph: {
      type,
      siteName: brand.name,
      locale: "en_GB",
      url: socialPath ? new URL(socialPath, SITE_URL).href : canonical,
      title: socialTitle,
      description: socialDescription,
      images,
      ...(type === "article" && publishedTime ? { publishedTime } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description: socialDescription,
      images,
    },
  };
}
