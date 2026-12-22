import config from "@payload-config";
import { getPayload } from "payload";
import { cache } from "react";

import { announcements as fallbackAnnouncements, brand, reviews as reviewsChrome } from "@/data/home";
import { RETIRED_SIGNUP_INVITE } from "@/lib/retired-announcements";
import { cachedRead } from "@/lib/storefront-cache";

/**
 * Read layer between the storefront and Payload. Every getter is wrapped so a
 * missing database (fresh clone, CI build) degrades gracefully to the checked-in
 * copy — never to invented sample records.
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

export type SnippetBlock = { html: string; enabled: boolean };

const EMPTY_SNIPPETS = { head: "", body: "", footer: "" };

const readSnippets = cachedRead("snippets", async () => {
  const payload = await db();
  const doc = await payload.findGlobal({ slug: "code-snippets" });
  return {
    head: doc.headEnabled === false ? "" : (doc.head ?? ""),
    body: doc.bodyEnabled === false ? "" : (doc.body ?? ""),
    footer: doc.footerEnabled === false ? "" : (doc.footer ?? ""),
  };
});

/** Raw code injection blocks, keyed by where they belong in the document. */
export const getSnippets = cache(async () => safe(() => readSnippets(), EMPTY_SNIPPETS));

export type AnnouncementItem = { message: string; link?: string | null };

const readAnnouncements = cachedRead("announcements", async () => {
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
});

export const getAnnouncements = cache(async () => {
  return safe(() => readAnnouncements(), {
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

/** Quotes come only from editor-managed CMS testimonials — never sample copy. */
const EMPTY_TESTIMONIALS: HomepageTestimonials = {
  label: reviewsChrome.label,
  title: reviewsChrome.title,
  rating: 0,
  ratingCaption: reviewsChrome.ratingCaption,
  count: 0,
  countCaption: reviewsChrome.countCaption,
  items: [],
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
    if (!items.length) return EMPTY_TESTIMONIALS;
    return {
      label: reviewsChrome.label,
      title: reviewsChrome.title,
      rating: items.reduce((total, item) => total + item.rating, 0) / items.length,
      ratingCaption: reviewsChrome.ratingCaption,
      count: items.length,
      countCaption: items.length === 1 ? "customer testimonial" : "customer testimonials",
      items,
    };
  }, EMPTY_TESTIMONIALS);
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
