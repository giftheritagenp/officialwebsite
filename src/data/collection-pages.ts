import { brand } from "./home";

/** Editorial collection landings. Keep the old filter slugs (notably
 * "tableware") separate from these public URLs so saved filter links work. */
export const collectionPages = [
  {
    slug: "candles",
    categorySlug: "candles",
    title: "Candles",
    image: "/images/glass-candle-trio.jpg",
    conceptImage: true,
    hero: {
      eyebrow: "( Collection / Candles )",
      title: "Candles",
      description:
        "A little light, a lasting gesture. Explore hand-poured candles and a gift-ready trio for the moments worth sharing.",
      ctaPrimary: "Explore candles",
      ctaSecondary: "All collections",
      meta: ["Poured by hand", "Cedar & rose notes", "Singles & a trio", "Wrapped for giving"],
    },
    introduction:
      "From a single candle to a trio ready to give, find a little warmth for someone you care about.",
    description: `Shop hand-poured candles and candle gift sets from ${brand.name}. Illustrative concept imagery; confirm current details before ordering.`,
  },
  {
    slug: "soaps",
    categorySlug: "soaps",
    title: "Soaps",
    image: "/images/soap-box.jpg",
    conceptImage: false,
    hero: {
      eyebrow: "( Collection / Soaps )",
      title: "Soaps",
      description:
        "A daily ritual, made to be given. Discover cold-process soap bars and a gift-ready trio, thoughtfully wrapped in Bhaktapur.",
      ctaPrimary: "Explore soaps",
      ctaSecondary: "All collections",
      meta: ["Cold-process bars", "Neem & turmeric", "Himalayan rose", "A trio for gifting"],
    },
    introduction:
      "From individual bars to a boxed trio, thoughtful small gifts for everyday rituals.",
    description: `Discover cold-process soap bars and a gift trio from ${brand.name}, wrapped for giving in Bhaktapur.`,
  },
  {
    slug: "bowls-jars",
    categorySlug: "tableware",
    title: "Bowls & Jars",
    image: "/images/premium-serving-bowl.jpg",
    conceptImage: true,
    hero: {
      eyebrow: "( Collection / Bowls & Jars )",
      title: "Bowls & Jars",
      description:
        "Forms to give, details to keep. Explore aesthetic bowls and premium candle jars selected with thoughtful gifting in mind.",
      ctaPrimary: "Explore the edit",
      ctaSecondary: "All collections",
      meta: ["Aesthetic bowls", "Premium candle jars", "Selected for gifting", "Illustrative imagery"],
    },
    introduction:
      "Considered shapes for the table and home, selected to give or to keep. Confirm current designs and details before ordering.",
    description: `Explore aesthetic bowls and premium candle jars at ${brand.name}. Images are illustrative concepts; confirm current appearance, materials and availability.`,
  },
] as const;

/** These two category URLs share a standalone teaser until their full pages
 * are ready. Existing Shop and Collection query filters remain available. */
export const comingSoonPages = [
  { slug: "lights", categorySlug: "lighting", title: "Lights" },
  { slug: "apparel", categorySlug: "apparel", title: "Apparel" },
] as const;

export function collectionHref(categorySlug: string) {
  const page = collectionPages.find((item) => item.categorySlug === categorySlug) ??
    comingSoonPages.find((item) => item.categorySlug === categorySlug);
  return page ? `/collections/${page.slug}` : `/collection?category=${categorySlug}`;
}
