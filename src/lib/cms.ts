import config from "@payload-config";
import { getPayload } from "payload";
import { cache } from "react";

import { announcements as fallbackAnnouncements, brand, reviews as fallbackReviews, type Product } from "@/data/home";
import { getProduct, legacyProducts, parsePrice } from "@/data/site";
import { RETIRED_SIGNUP_INVITE } from "@/lib/retired-announcements";

/**
 * Read layer between the storefront and Payload. Every getter is wrapped so a
 * missing database (fresh clone, CI build) degrades to the checked-in copy
 * rather than failing the page.
 */
async function db() {
  return getPayload({ config });
}

async function safe<T>(read: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await read();
  } catch (error) {
    console.warn("[cms] falling back to static content:", (error as Error).message);
    return fallback;
  }
}

/**
 * Payload stores upload URLs as absolute (`serverURL + /api/media/file/...`).
 * The storefront always runs on its own origin, so store them relative — that
 * also keeps next/image happy in preview and production alike.
 */
function relativeMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return url.replace(/^https?:\/\/[^/]+/, "");
}

export type SnippetBlock = { html: string; enabled: boolean };

const EMPTY_SNIPPETS = { head: "", body: "", footer: "" };
const OLD_CONCEPT_PHOTOS = [
  "candle-cedar.jpg", "candle-rose.jpg", "candle-trio.jpg",
  "bowl-terracotta.jpg", "bowl-stoneware.jpg", "plates-brass.jpg",
];

/** Raw code injection blocks, keyed by where they belong in the document. */
export const getSnippets = cache(async () => {
  return safe(async () => {
    const payload = await db();
    const doc = await payload.findGlobal({ slug: "code-snippets" });
    return {
      head: doc.headEnabled === false ? "" : (doc.head ?? ""),
      body: doc.bodyEnabled === false ? "" : (doc.body ?? ""),
      footer: doc.footerEnabled === false ? "" : (doc.footer ?? ""),
    };
  }, EMPTY_SNIPPETS);
});

export type AnnouncementItem = { message: string; link?: string | null };

export const getAnnouncements = cache(async () => {
  return safe(async () => {
    const payload = await db();
    const [settings, list] = await Promise.all([
      payload.findGlobal({ slug: "store-settings" }),
      payload.find({ collection: "announcements", limit: 50, sort: "order", where: { active: { equals: true } } }),
    ]);
    return {
      enabled: settings.announcementEnabled !== false,
      behaviour: (settings.announcementBehaviour ?? "slide") as "slide" | "marquee",
      speed: settings.announcementSpeed ?? 5,
      // Existing CMS databases can still hold the old signup invite; never
      // advertise a form that is no longer part of the storefront.
      items: list.docs
        .filter((doc) => doc.message !== RETIRED_SIGNUP_INVITE)
        .map((doc) => ({
          message: doc.message === "Hand-poured in Kathmandu"
            ? "Candles hand-poured in Bhaktapur"
            : doc.message,
          link: doc.link ?? null,
        })),
    };
  }, {
    enabled: true,
    behaviour: "slide" as const,
    speed: 5,
    items: fallbackAnnouncements.map((message) => ({ message, link: null })),
  });
});

export type HomepageTestimonial = {
  id: string;
  name: string;
  city?: string;
  quote: string;
  bought: string;
  rating: number;
};

export type HomepageTestimonials = {
  label: string;
  title: string;
  rating: number;
  ratingCaption: string;
  count: number;
  countCaption: string;
  items: HomepageTestimonial[];
};

/** Keep the current homepage copy until a real testimonial is entered (or if
 * the CMS is unavailable); never mix sample quotes with editor-managed ones. */
const FALLBACK_TESTIMONIALS: HomepageTestimonials = {
  ...fallbackReviews,
  items: fallbackReviews.items.map((item, index) => ({ ...item, id: `sample-${index}`, rating: 5 })),
};

export const getHomepageTestimonials = cache(async (): Promise<HomepageTestimonials> => {
  return safe(async () => {
    const payload = await db();
    const docs = [];
    for (let page = 1; ; page += 1) {
      const result = await payload.find({
        collection: "testimonials", page, limit: 100,
        sort: "-createdAt", depth: 0, overrideAccess: false,
      });
      docs.push(...result.docs);
      if (!result.hasNextPage) break;
    }
    const items: HomepageTestimonial[] = docs.flatMap((doc) => {
      const rating = Number(doc.rating);
      const name = doc.customerName?.trim();
      const quote = doc.content?.trim();
      const bought = doc.boughtProduct?.trim();
      if (!name || !quote || !bought || !Number.isInteger(rating) || rating < 1 || rating > 5) return [];
      return [{ id: String(doc.id), name, quote, bought, rating }];
    });
    if (!items.length) return FALLBACK_TESTIMONIALS;
    return {
      ...fallbackReviews,
      rating: items.reduce((total, item) => total + item.rating, 0) / items.length,
      count: items.length,
      countCaption: items.length === 1 ? "customer testimonial" : "customer testimonials",
      items,
    };
  }, FALLBACK_TESTIMONIALS);
});

export const getStoreSettings = cache(async () => {
  return safe(async () => {
    const payload = await db();
    const settings = await payload.findGlobal({ slug: "store-settings" });
    return {
      freeShippingThreshold: settings.freeShippingThreshold ?? 5000,
      shippingFee: settings.shippingFee ?? 150,
      supportEmail: settings.supportEmail ?? brand.email,
    };
  }, {
    freeShippingThreshold: 5000,
    shippingFee: 150,
    supportEmail: brand.email,
  });
});

/** Eight products carrying the "Show in Bestsellers" flag, newest first. */
export const getBestsellerProducts = cache(async (): Promise<Product[]> => {
  return safe(async () => {
    const payload = await db();
    const result = await payload.find({
      collection: "products",
      where: { featuredBestSeller: { equals: true } },
      limit: 8,
      depth: 1,
    });
    return result.docs.map((doc) => {
      const gallery = (doc.story?.gallery ?? [])
        .map((item: { image?: unknown }) => {
          const image = item.image as
            | { url?: string | null; mimeType?: string | null }
            | number
            | null
            | undefined;
          if (!image || typeof image !== "object" || image.mimeType?.startsWith("video/")) return null;
          return relativeMediaUrl(image.url);
        })
        .filter((url: string | null | undefined): url is string => Boolean(url));
      const slug = doc.meta?.slug ?? doc.sku;
      const staticProduct = getProduct(slug);
      const legacy = legacyProducts[slug];
      const firstImage = doc.story?.gallery?.[0]?.image;
      const firstFilename = firstImage && typeof firstImage === "object"
        ? firstImage.filename
        : undefined;
      const usesOldPhoto = doc.story?.gallery?.some((item: { image?: unknown }) => {
        const image = item.image as { filename?: string } | number | null | undefined;
        return image && typeof image === "object" && OLD_CONCEPT_PHOTOS.includes(image.filename ?? "");
      });
      // Never render retired product media or demo names in the storefront,
      // even before an older CMS has been re-seeded.
      if (staticProduct?.conceptImage && (
        (legacy && doc.title === legacy.title) || usesOldPhoto
      )) {
        return {
          ...staticProduct,
          price: `Rs ${(doc.pricing?.price ?? parsePrice(staticProduct.price)).toLocaleString("en-IN")}`,
          featured: true,
        } satisfies Product;
      }

      const firstCollection = doc.collections?.[0];
      return {
        slug,
        name: doc.title,
        category:
          firstCollection && typeof firstCollection === "object" ? firstCollection.title : "",
        price: `Rs ${(doc.pricing?.price ?? 0).toLocaleString("en-IN")}`,
        img: gallery[0] ?? "/images/hero-still.jpg",
        imgHover: gallery[1] ?? gallery[0] ?? "/images/hero-still.jpg",
        featured: true,
        conceptImage: Boolean(
          staticProduct?.conceptImage &&
          firstFilename === staticProduct.img.split("/").at(-1),
        ),
      } satisfies Product;
    });
  }, []);
});
