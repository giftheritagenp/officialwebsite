import config from "@payload-config";
import { getPayload } from "payload";
import { cache } from "react";

export type SocialImage = { img: string; alt: string };

type MediaRecord = {
  url?: string | null;
  alt?: string | null;
  mimeType?: string | null;
};

/**
 * Homepage social photos are selected from the public Media library, so
 * uploads stored in Vercel Blob work without copying their URLs into source.
 * Local Payload URLs are kept origin-relative for previews and production.
 */
function storefrontImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https:\/\//i.test(url)) return url;
  if (/^http:\/\//i.test(url)) {
    try {
      const parsed = new URL(url);
      return parsed.pathname.startsWith("/api/media/file/")
        ? `${parsed.pathname}${parsed.search}`
        : null;
    } catch {
      return null;
    }
  }
  if (url.startsWith("/") && !url.startsWith("//") && !url.includes("\\")) return url;
  return null;
}

/** Latest six uploaded images form the homepage Instagram photo strip. */
export const getHomepageSocialImages = cache(async (): Promise<SocialImage[]> => {
  try {
    const payload = await getPayload({ config });
    const result = await payload.find({
      collection: "media",
      where: { mimeType: { contains: "image/" } },
      limit: 100,
      sort: "-createdAt",
      depth: 0,
      overrideAccess: false,
    });

    return (result.docs as unknown as MediaRecord[])
      .flatMap((media): SocialImage[] => {
        const img = storefrontImageUrl(media.url);
        if (!img) return [];
        return [{ img, alt: media.alt?.trim() || "Gift Heritage Nepal handmade gifts" }];
      })
      .slice(0, 6);
  } catch (error) {
    console.warn("[social] Could not load homepage social photos:", (error as Error).message);
    return [];
  }
});
