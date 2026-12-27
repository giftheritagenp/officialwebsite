/**
 * Homepage copy and site chrome — Gift Heritage Nepal.
 *
 * This file holds the brand's own copy only. The catalogue (products,
 * collections, occasions), the journal and customer quotes all live in the CMS
 * and are read at request time — no demo/sample records are kept in the repo.
 */

export const brand = {
  name: "Gift Heritage Nepal",
  /** short form for the nav lockup */
  wordmark: "GHN",
  /** long form for the oversized footer wordmark */
  wordmarkLong: "GIFT HERITAGE",
  legal: "Gift Heritage Nepal Pvt. Ltd.",
  email: "hello.giftheritagenp@gmail.com",
  instagramHandle: "@giftheritagenepal",
  instagramUrl: "https://www.instagram.com/giftheritagenepal/",
  hashtag: "#GiftHeritageNepal",
  city: "Bhaktapur",
  address: "Bhaktapur, Nepal",
};

export const announcements = [
  "Free delivery inside Kathmandu Valley on orders over Rs 5,000",
  "Dashain & Tihar gift boxes — pre-order open",
  "Candles hand-poured in Bhaktapur",
  "7-day returns, no questions",
];

export const hero = {
  eyebrow: "( Gift-wrapped in Bhaktapur )",
  title: "Made for Moments",
  // No supporting description under the headline: eyebrow, title and CTAs only.
  ctaPrimary: "Shop the collection",
  ctaSecondary: "Explore gifts",
  // No meta row on the homepage hero: the four service benefits were removed
  // at the bottom of the section. Collection landings still pass their own.
};

/** A catalogue card. Every instance comes from the CMS at request time. */
export type Product = {
  slug: string;
  name: string;
  category: string;
  price: string;
  img: string;
  imgHover: string;
  featured?: boolean;
  /** Slugs of the collections the product is filed under (shop filters). */
  categorySlugs?: string[];
  /** CMS product without a photo; show a neutral placeholder instead. */
  imagePending?: boolean;
};

/** Section chrome only — the quotes themselves are CMS testimonials. */
export const reviews = {
  label: "( Reviews )",
  title: "Given, kept, repurchased.",
  ratingCaption: "average rating",
  countCaption: "verified reviews",
};

/** Section chrome only — the entries themselves are CMS journal posts. */
export const journal = {
  label: "( The journal )",
  title: "Journal",
  cta: "All notes",
};

/** Social section chrome; the photos are the curated product shots below. */
export const instagram = {
  label: "( @giftheritagenepal )",
  title: "Crafted, Gifted, Cherished.",
  copy: "Tag #GiftHeritageNepal to be featured.",
  cta: "Follow on Instagram",
};

/**
 * "Crafted, Gifted, Cherished." photo strip.
 *
 * Curated product photography from the shop — this exact set, in this order —
 * rather than the latest Media library uploads. Each URL is the lead image of
 * the live product page it is named after.
 */
export const instagramTiles = [
  {
    img: "https://abp9t0scgkh9s3gh.public.blob.vercel-storage.com/76467cb5-6dcd-4499-95e9-ffd2f91c473c/Fluted%20Stone%20Candle.webp",
    alt: "Fluted Stone Candle in a marbled fluted stone vessel",
  },
  {
    img: "https://abp9t0scgkh9s3gh.public.blob.vercel-storage.com/24f43567-7555-41e1-9553-062c1b097de6/Cute%20Bowl%20Candle.webp",
    alt: "Cute Bowl Candle in a grey marbled lidded bowl",
  },
  {
    img: "https://abp9t0scgkh9s3gh.public.blob.vercel-storage.com/6a7b2eca-0ab3-4516-9568-b6f1312fee0e/Concrete%20Gypsum%20Jar%20Candle.webp",
    alt: "Concrete Gypsum Jar Candle in a fluted marble vessel",
  },
  {
    img: "https://abp9t0scgkh9s3gh.public.blob.vercel-storage.com/3a4f1970-d77d-4646-8c12-7ac692fc755d/Concrete%20Rugged%20Jar%20Candle.jpg",
    alt: "Concrete Rugged Jar Candle with a marbled textured lid",
  },
  {
    img: "https://abp9t0scgkh9s3gh.public.blob.vercel-storage.com/24f29c37-9974-46a7-9102-67751c49b5ce/Clean%20Gypsum%20Jar%20Candle.webp",
    alt: "Smooth Marbled Gypsum Jar Candle with creamy white wax",
  },
];

export const giftingCTA = {
  eyebrow: "( Thoughtful gifting )",
  title: "A thoughtful gift starts here.",
  copy:
    "Find hand-poured candles, soaps, and selected aesthetic bowls and premium candle jars for thoughtful gifting. Each order is wrapped by hand in Bhaktapur.",
  cta: "Explore the gift edit",
};

export const footer = {
  columns: [
    {
      title: "Shop",
      links: ["All Products", "Collection", "Occasions", "New Arrivals"],
    },
    {
      title: "Brand",
      links: ["About", "Journal"],
    },
    {
      title: "Help",
      links: ["Help & FAQ", "Contact", "Shipping & Returns"],
    },
    {
      title: "Follow",
      links: ["Instagram", "Facebook", "Tiktok", "Whatsapp"],
    },
    {
      title: "Studio",
      links: [brand.address, brand.email],
    },
  ],
  legal: ["Privacy", "Terms"],
};
