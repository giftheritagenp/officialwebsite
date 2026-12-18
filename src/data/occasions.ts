/**
 * Storefront gifting edits. The shop catalogue is the source of product cards;
 * these lists choose which of those products to show for each occasion.
 * Payload retains a single primary occasion per product for admin organization.
 */
export type Occasion = {
  slug: string;
  title: string;
  description: string;
  productSlugs: readonly string[];
};

export const occasions: Occasion[] = [
  {
    slug: "dashain",
    title: "Dashain",
    description: "Considered gifts for the biggest celebration of the year.",
    productSlugs: [
      "himalayan-cedar-candle",
      "everest-candle-trio",
      "premium-serving-bowl",
      "neem-turmeric-soap",
      "soap-gift-trio",
      "heritage-longsleeve-ink",
      "heritage-tee-3-pack",
    ],
  },
  {
    slug: "tihar",
    title: "Tihar",
    description: "Candles, lights and small gifts for days of celebration.",
    productSlugs: [
      "rose-oud-candle",
      "everest-candle-trio",
      "premium-candle-jar",
      "himalayan-rose-soap",
      "soap-gift-trio",
      "copper-table-lamp",
    ],
  },
  {
    slug: "weddings",
    title: "Weddings",
    description: "Pieces to give to the couple and those who made the day.",
    productSlugs: [
      "rose-oud-candle",
      "everest-candle-trio",
      "premium-serving-bowl",
      "aesthetic-gift-bowls",
      "himalayan-rose-soap",
      "soap-gift-trio",
      "copper-table-lamp",
    ],
  },
  {
    slug: "housewarming",
    title: "Housewarming",
    description: "Aesthetic pieces and thoughtful gifts for a new home.",
    productSlugs: [
      "himalayan-cedar-candle",
      "premium-serving-bowl",
      "premium-candle-jar",
      "aesthetic-gift-bowls",
      "soap-gift-trio",
      "copper-table-lamp",
    ],
  },
  {
    slug: "birthdays",
    title: "Birthdays",
    description: "Something personal to wrap, give and enjoy.",
    productSlugs: [
      "rose-oud-candle",
      "premium-candle-jar",
      "himalayan-rose-soap",
      "soap-gift-trio",
      "heritage-heavyweight-tee",
      "heritage-tee-washed-black",
      "retro-graphic-tee-mud",
      "court-tee-rust",
    ],
  },
  {
    slug: "corporate",
    title: "Corporate",
    description: "Gifting ideas for teams, partners and clients.",
    productSlugs: [
      "everest-candle-trio",
      "aesthetic-gift-bowls",
      "soap-gift-trio",
      "heritage-tee-washed-black",
      "heritage-longsleeve-ink",
      "heritage-tee-3-pack",
    ],
  },
];
