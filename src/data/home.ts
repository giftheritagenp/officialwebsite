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

/**
 * Brand statement between the hero and the new arrivals rail. The headline is
 * split in two so the second half can take the brand rust, the way the
 * reference composition sets its two clauses in different tones.
 */
export const statement = {
  eyebrow: "Beyond ordinary gift",
  titleLead: "Every bond.",
  titleAccent: "Every gift.",
  copy: "We believe every loved one deserves a gift that says, \"You matter to me.\"",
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

export const stripMarquee = [
  "Crafted for Giving",
  "Customized Gift Packages",
  "Candles & Soaps",
  "Premium Bowls",
  "High Quality Tees & Shorts",
  "Lights",
];

export const process = {
  label: "( Made by hand )",
  statement:
    "Everything starts in our local workshop. Handmade candles, aesthetic bowls and premium candle jars are selected for gifting, and apparel is cut from heavyweight cotton. Each order is carefully packed before it leaves us - nothing arrives needing a gift bag.",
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

/** Social section chrome; photos are selected from uploaded CMS media. */
export const instagram = {
  label: "( @giftheritagenepal )",
  title: "Crafted, Gifted, Cherished.",
  copy: "Tag #GiftHeritageNepal to be featured.",
  cta: "Follow on Instagram",
};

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
