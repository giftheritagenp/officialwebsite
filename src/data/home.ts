/**
 * Homepage content — Gift Heritage Nepal.
 * Structure and slots match the reference 1:1; the brand, products and copy
 * are Gift Heritage Nepal's: hand-poured candles, selected bowls and candle
 * jars, soaps, lights and apparel, gift-wrapped in Bhaktapur.
 */

export const brand = {
  name: "Gift Heritage Nepal",
  /** short form for the nav lockup */
  wordmark: "GHN",
  /** long form for the oversized footer wordmark */
  wordmarkLong: "GIFT HERITAGE",
  legal: "Gift Heritage Nepal Pvt. Ltd.",
  email: "hello@giftheritagenepal.com",
  instagramHandle: "@giftheritagenepal",
  hashtag: "#GiftHeritageNepal",
  city: "Bhaktapur",
  address: "Bhaktapur, Nepal",
};

export const announcements = [
  "Free delivery inside Kathmandu Valley on orders over Rs 5,000",
  "Dashain & Tihar gift boxes — pre-order open",
  "Candles hand-poured in Bhaktapur",
  "7-day returns, no questions",
  "Join the list for early access",
];

export const nav = {
  left: ["Shop", "Gifts", "Lookbook", "Journal", "About"],
  right: ["Help"],
};

export const hero = {
  eyebrow: "( Gift-wrapped in Bhaktapur )",
  title: "Crafted for Giving",
  description:
    "Handcrafted gifts made with heart and attention to detail. Find something meaningful that shows you care, and make every occasion feel unforgettable.",
  ctaPrimary: "Shop the collection",
  ctaSecondary: "Explore gifts",
  meta: [
    "Est. 2019 — Bhaktapur",
    "Candles · Bowls & Jars · Soaps",
    "Apparel & lights",
    "Gift-wrapped by hand",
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
    category: "Lighting",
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
    desc: "Cold-pressed bars, cured six weeks, boxed ready to give.",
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
  "Gift-wrapped in Bhaktapur",
  "Gift-wrapped by hand",
  "Selected and gift-wrapped with care",
];

export const editorials: { eyebrow: string; title: string; cta: string; img: string; conceptImage?: boolean }[] = [
  {
    eyebrow: "Gift edit — Dashain & Tihar",
    title: "Five gifts that arrive ready to give.",
    cta: "Shop the gift edit",
    img: "/images/glass-candle-trio.jpg",
    conceptImage: true,
  },
  {
    eyebrow: "Lookbook — Heritage",
    title: "Pieces made to be kept, not replaced.",
    cta: "View the lookbook",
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

export const lookbook = {
  eyebrow: "( Lookbook — Heritage )",
  title: "Kept, not replaced",
  copy:
    "Apparel photographed in Patan, alongside illustrative gifting ideas for candles, bowls and candle jars.",
  cta: "View the lookbook",
  img: "/images/lookbook.jpg",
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
    { img: "/images/rose-glass-candle.jpg", handle: null, conceptImage: true },
    { img: "/images/model-a.jpg", handle: "@rohit.wears", conceptImage: false },
    { img: "/images/soap-rose.jpg", handle: "@sneha.r", conceptImage: false },
    { img: "/images/premium-candle-jar.jpg", handle: null, conceptImage: true },
    { img: "/images/lamp-copper.jpg", handle: "@korala.studio", conceptImage: false },
    { img: "/images/product-chalk.jpg", handle: "@bikash.m", conceptImage: false },
  ],
};

export const nextDrop = {
  eyebrow: "( Gift boxes — Next release )",
  title: "Next gift box. 300 made. No restock.",
  copy:
    "Dashain and Tihar boxes go out first to the list — an hour before they appear here.",
  cta: "Join the waitlist",
};

export const newsletter = {
  label: "( Newsletter )",
  title: "First look at the new collection.",
  cta: "Join the list",
  note: "Early access, new pours and the odd studio note. No spam.",
};

export const footer = {
  columns: [
    {
      title: "Shop",
      links: ["All products", "New arrivals", "Gift boxes", "Next release"],
    },
    {
      title: "Brand",
      links: ["About", "Lookbook", "Journal"],
    },
    {
      title: "Help",
      links: ["Help & FAQ", "Size guide", "Contact", "Shipping & returns"],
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
