/**
 * Homepage content — Gift Heritage Nepal.
 * The reference layout is adapted to Gift Heritage Nepal's brand and catalogue:
 * hand-poured candles, selected bowls and candle
 * jars, soaps, lights and apparel, gift-wrapped in Bhaktapur.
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
  title: "Crafted for Giving",
  description:
    "Handcrafted gifts made with heart and attention to detail. Find something meaningful that shows you care, and make every occasion feel unforgettable.",
  ctaPrimary: "Shop the collection",
  ctaSecondary: "Explore gifts",
  meta: [
    { title: "Fast Delivery", description: "Delivery within 2 business days" },
    { title: "Cash on Delivery Available", description: "Pay when your order arrives at your door" },
    { title: "100% Genuine Products", description: "Authentic items, quality checked before dispatch" },
    { title: "Dedicated Support", description: "Reach us anytime via call, WhatsApp, or email" },
  ],
};

export type Product = {
  slug: string;
  name: string;
  category: string;
  price: string;
  img: string;
  imgHover: string;
  featured?: boolean;
  /** part of the gift edit (?filter=gift) */
  gift?: boolean;
  /** Concept art, not a photo of the actual item. */
  conceptImage?: boolean;
  /** CMS product without a photo; show a neutral placeholder instead. */
  imagePending?: boolean;
};

export const newArrivals: Product[] = [
  {
    slug: "himalayan-cedar-candle",
    name: "Himalayan Cedar Candle",
    category: "Candles",
    price: "Rs 1,850",
    img: "/images/cedar-glass-candle.jpg",
    imgHover: "/images/glass-candle-trio.jpg",
    featured: true,
    gift: true,
    conceptImage: true,
  },
  {
    slug: "rose-oud-candle",
    name: "Rose & Oud Candle",
    category: "Candles",
    price: "Rs 1,950",
    img: "/images/rose-glass-candle.jpg",
    imgHover: "/images/cedar-glass-candle.jpg",
    gift: true,
    conceptImage: true,
  },
  {
    slug: "everest-candle-trio",
    name: "Everest Candle Trio — Gift Set",
    category: "Candles",
    price: "Rs 4,200",
    img: "/images/glass-candle-trio.jpg",
    imgHover: "/images/rose-glass-candle.jpg",
    gift: true,
    conceptImage: true,
  },
  {
    slug: "premium-serving-bowl",
    name: "Premium Serving Bowl",
    category: "Bowls & Jars",
    price: "Rs 2,400",
    img: "/images/premium-serving-bowl.jpg",
    imgHover: "/images/aesthetic-gift-bowls.jpg",
    conceptImage: true,
  },
];

export const bestsellers: Product[] = [
  {
    slug: "premium-candle-jar",
    name: "Premium Candle Jar",
    category: "Bowls & Jars",
    price: "Rs 3,600",
    img: "/images/premium-candle-jar.jpg",
    imgHover: "/images/premium-candle-jar.jpg",
    gift: true,
    conceptImage: true,
  },
  {
    slug: "aesthetic-gift-bowls",
    name: "Aesthetic Gift Bowls — Pair",
    category: "Bowls & Jars",
    price: "Rs 2,950",
    img: "/images/aesthetic-gift-bowls.jpg",
    imgHover: "/images/premium-serving-bowl.jpg",
    gift: true,
    conceptImage: true,
  },
  {
    slug: "neem-turmeric-soap",
    name: "Neem & Turmeric Soap",
    category: "Soaps",
    price: "Rs 450",
    img: "/images/soap-neem.jpg",
    imgHover: "/images/soap-rose.jpg",
  },
  {
    slug: "himalayan-rose-soap",
    name: "Himalayan Rose Soap Bar",
    category: "Soaps",
    price: "Rs 480",
    img: "/images/soap-rose.jpg",
    imgHover: "/images/soap-box.jpg",
  },
  {
    slug: "soap-gift-trio",
    name: "Soap Gift Box — Trio",
    category: "Soaps",
    price: "Rs 1,350",
    img: "/images/soap-box.jpg",
    imgHover: "/images/soap-neem.jpg",
    gift: true,
  },
  {
    slug: "copper-table-lamp",
    name: "Hammered Copper Table Lamp",
    category: "Lights",
    price: "Rs 5,400",
    img: "/images/lamp-copper.jpg",
    imgHover: "/images/lamp-copper.jpg",
    gift: true,
  },
  {
    slug: "heritage-heavyweight-tee",
    name: "Heritage Heavyweight Tee — Off White",
    category: "Apparel",
    price: "Rs 1,450",
    img: "/images/product-chalk.jpg",
    imgHover: "/images/model-a.jpg",
  },
  {
    slug: "heritage-tee-washed-black",
    name: "Heritage Heavyweight Tee — Washed Black",
    category: "Apparel",
    price: "Rs 1,450",
    img: "/images/product-black.jpg",
    imgHover: "/images/model-b.jpg",
  },
  {
    slug: "heritage-longsleeve-ink",
    name: "Heritage Longsleeve — Ink",
    category: "Apparel",
    price: "Rs 1,750",
    img: "/images/product-ink.jpg",
    imgHover: "/images/model-b.jpg",
  },
  {
    slug: "retro-graphic-tee-mud",
    name: "Retro Graphic Tee — Mud",
    category: "Apparel",
    price: "Rs 1,650",
    img: "/images/product-mud.jpg",
    imgHover: "/images/model-a.jpg",
  },
  {
    slug: "court-tee-rust",
    name: "Court Tee — Rust",
    category: "Apparel",
    price: "Rs 1,450",
    img: "/images/product-rust.jpg",
    imgHover: "/images/model-a.jpg",
  },
  {
    slug: "heritage-tee-3-pack",
    name: "Heritage Tee 3-Pack — White / Black / Mud",
    category: "Apparel",
    price: "Rs 3,900",
    img: "/images/cat-multipacks.jpg",
    imgHover: "/images/product-chalk.jpg",
    gift: true,
  },
];

/** Five-card homepage edit. Reuse a listed gift set rather than inventing stock
 * or moving it in the catalogue (which would change existing product SKUs). */
export const newArrivalShowcase: Product[] = [
  ...newArrivals,
  ...bestsellers.filter((product) => product.slug === "soap-gift-trio"),
];

export const categories: { slug: string; title: string; desc: string; img: string; conceptImage?: boolean }[] = [
  {
    slug: "candles",
    title: "Candles",
    desc: "Hand-poured candles chosen for gifting.",
    img: "/images/glass-candle-trio.jpg",
    conceptImage: true,
  },
  {
    slug: "tableware", // retain existing filter links
    title: "Bowls & Jars",
    desc: "Aesthetic bowls and premium candle jars for giving and keeping.",
    img: "/images/premium-serving-bowl.jpg",
    conceptImage: true,
  },
  {
    slug: "soaps",
    title: "Soaps",
    desc: "Cold-process bars, cured six weeks, boxed ready to give.",
    img: "/images/soap-box.jpg",
  },
  {
    slug: "lighting",
    title: "Lights",
    desc: "Warm, low light — copper, glass and woven shades.",
    img: "/images/lamp-copper.jpg",
  },
  {
    slug: "apparel",
    title: "Apparel",
    desc: "Heavyweight tees, retro shirts, joggers and shorts.",
    img: "/images/model-a.jpg",
  },
];

export const stripMarquee = [
  "Crafted for Giving",
  "Customized Gift Packages",
  "Candles & Soaps",
  "Premium Bowls",
  "High Quality Tees & Shorts",
  "Lights",
];

export const editorials: { eyebrow: string; title: string; cta: string; href: string; img: string; conceptImage?: boolean }[] = [
  {
    eyebrow: "Occasions — Gifting",
    title: "Thoughtful gifts, ready to give.",
    cta: "Explore occasions",
    href: "/occasions",
    img: "/images/glass-candle-trio.jpg",
    conceptImage: true,
  },
  {
    eyebrow: "Collection — Apparel",
    title: "Pieces made to be kept, not replaced.",
    cta: "Shop apparel",
    href: "/collection?category=apparel",
    img: "/images/model-a.jpg",
  },
];

export const process = {
  label: "( Made by hand )",
  statement:
    "Everything starts in our local workshop. Candles are poured by hand, aesthetic bowls and premium candle jars are selected for gifting, and apparel is cut from heavyweight cotton. Each order is wrapped in kraft paper and tied with jute before it leaves us — nothing arrives needing a gift bag.",
};

export const reviews = {
  label: "( Reviews )",
  title: "Given, kept, repurchased.",
  rating: 4.9,
  ratingCaption: "average rating",
  count: 312,
  countCaption: "verified reviews",
  items: [
    {
      quote:
        "The cedar candle arrived wrapped in kraft paper with a handwritten note. The scent and presentation felt so thoughtful.",
      name: "Prakriti S.",
      city: "Lalitpur",
      bought: "Himalayan Cedar Candle",
    },
    {
      quote:
        "Bought the rose soap for my mother and ended up ordering another bar for our own home.",
      name: "Anish T.",
      city: "Kathmandu",
      bought: "Himalayan Rose Soap Bar",
    },
    {
      quote:
        "The soap box is the easiest gift I have ever given. Everyone assumed it cost twice what it did.",
      name: "Maya G.",
      city: "Pokhara",
      bought: "Soap Gift Box — Trio",
    },
    {
      quote:
        "Tee is properly heavy, not the thin cotton you get locally. Washed it four times and it has kept its shape.",
      name: "Rohit K.",
      city: "Bhaktapur",
      bought: "Heritage Heavyweight Tee",
    },
    {
      quote:
        "The copper lamp throws the warmest light in the flat. Packaging was plastic-free, which mattered to me.",
      name: "Sneha R.",
      city: "Kathmandu",
      bought: "Hammered Copper Table Lamp",
    },
    {
      quote:
        "Ordered on a Tuesday, delivered Thursday inside the valley, and the neem soap was wrapped with real care.",
      name: "Bikash M.",
      city: "Kathmandu",
      bought: "Neem & Turmeric Soap",
    },
  ],
};

export const journal = {
  label: "( The journal )",
  title: "Journal",
  cta: "All notes",
  items: [
    {
      category: "Gifting",
      read: "5 min",
      title: "A quiet guide to gifting handmade",
      excerpt:
        "What to give when you do not know the person well, and why the box matters as much as what is inside it.",
      img: "/images/soap-box.jpg",
      conceptImage: false,
    },
    {
      category: "Care",
      read: "3 min",
      title: "How to make a candle burn evenly",
      excerpt:
        "An even first burn and a trimmed wick can help a candle burn more evenly.",
      img: "/images/cedar-glass-candle.jpg",
      conceptImage: true,
    },
    {
      category: "Style",
      read: "4 min",
      title: "Wearing a heavyweight tee three ways",
      excerpt:
        "Layered under a retro shirt, alone with trousers, or under a jacket — same tee, three different outfits.",
      img: "/images/product-chalk.jpg",
      conceptImage: false,
    },
  ],
};

export const instagram = {
  label: "( @giftheritagenepal )",
  title: "Crafted, Gifted, Cherished.",
  copy: "Tag #GiftHeritageNepal to be featured.",
  cta: "Follow on Instagram",
  tiles: [
    {
      img: "/images/instagram/clean-gypsum-jar-candle.webp",
      alt: "Lit candle in a white marbled jar set on driftwood",
    },
    {
      img: "/images/instagram/tulip-bouquet.webp",
      alt: "Pink tulip-shaped candle bouquets tied with ivory ribbons",
    },
    {
      img: "/images/instagram/fluted-stone-candle.webp",
      alt: "Lit candle in a fluted grey-and-white bowl on driftwood",
    },
    {
      img: "/images/instagram/cute-bowl-candle.webp",
      alt: "Lit candle in a shallow marbled bowl beside its lid",
    },
    {
      img: "/images/instagram/concrete-rugged-jar-candle.webp",
      alt: "Lit candle in a textured grey-and-white jar beside its lid",
    },
    {
      img: "/images/instagram/concrete-gypsum-jar-candle.webp",
      alt: "Lit candle in a tall ridged marbled jar on driftwood",
    },
  ],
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
      links: ["All products", "Collection", "Occasions", "New arrivals", "Gift edit", "Thoughtful gifting"],
    },
    {
      title: "Brand",
      links: ["About", "Journal"],
    },
    {
      title: "Help",
      links: ["Help & FAQ", "Contact", "Shipping & returns"],
    },
    {
      title: "Follow",
      links: ["Instagram", "TikTok", "YouTube", "Pinterest"],
    },
    {
      title: "Studio",
      links: [brand.address, brand.email],
    },
  ],
  legal: ["Privacy", "Terms"],
};
