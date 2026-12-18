/**
 * Homepage content — Gift Heritage Nepal.
 * Structure and slots match the reference 1:1; the brand, products and copy
 * are Gift Heritage Nepal's: handmade candles, tableware, soaps, lights and
 * apparel, made and gift-wrapped in Kathmandu.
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
  city: "Kathmandu",
  address: "Thamel, Kathmandu 44600, Nepal",
};

export const announcements = [
  "Free delivery inside Kathmandu Valley on orders over Rs 5,000",
  "Dashain & Tihar gift boxes — pre-order open",
  "Hand-poured in Kathmandu",
  "7-day returns, no questions",
  "Join the list for early access",
];

export const nav = {
  left: ["Shop", "Gifts", "Lookbook", "Journal", "About"],
  right: ["Help", "Stockists"],
};

export const hero = {
  eyebrow: "( Handmade in Kathmandu )",
  title: "Crafted for Giving",
  description:
    "Handcrafted gifts made with heart and attention to detail. Find something meaningful that shows you care, and make every occasion feel unforgettable.",
  ctaPrimary: "Shop the collection",
  ctaSecondary: "Explore gifts",
  meta: [
    "Est. 2019 — Kathmandu",
    "Candles · Tableware · Soaps",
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
};

export const newArrivals: Product[] = [
  {
    slug: "himalayan-cedar-candle",
    name: "Himalayan Cedar Candle",
    category: "Candles",
    price: "Rs 1,850",
    img: "/images/candle-cedar.jpg",
    imgHover: "/images/candle-trio.jpg",
    featured: true,
    gift: true,
  },
  {
    slug: "rose-oud-candle",
    name: "Rose & Oud Candle",
    category: "Candles",
    price: "Rs 1,950",
    img: "/images/candle-rose.jpg",
    imgHover: "/images/candle-cedar.jpg",
    gift: true,
  },
  {
    slug: "everest-candle-trio",
    name: "Everest Candle Trio — Gift Set",
    category: "Candles",
    price: "Rs 4,200",
    img: "/images/candle-trio.jpg",
    imgHover: "/images/candle-rose.jpg",
    gift: true,
  },
  {
    slug: "terracotta-serving-bowl",
    name: "Terracotta Serving Bowl",
    category: "Tableware",
    price: "Rs 2,400",
    img: "/images/bowl-terracotta.jpg",
    imgHover: "/images/bowl-stoneware.jpg",
  },
];

export const bestsellers: Product[] = [
  {
    slug: "brass-rim-plates",
    name: "Brass-Rim Dinner Plates — Set of 2",
    category: "Tableware",
    price: "Rs 3,600",
    img: "/images/plates-brass.jpg",
    imgHover: "/images/bowl-stoneware.jpg",
    gift: true,
  },
  {
    slug: "stoneware-gift-bowls",
    name: "Stoneware Gift Bowls — Pair",
    category: "Tableware",
    price: "Rs 2,950",
    img: "/images/bowl-stoneware.jpg",
    imgHover: "/images/bowl-terracotta.jpg",
    gift: true,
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

export const categories = [
  {
    slug: "candles",
    title: "Candles",
    desc: "Hand-poured soy wax, wooden wicks, ceramic vessels worth keeping.",
    img: "/images/candle-trio.jpg",
  },
  {
    slug: "tableware",
    title: "Tableware",
    desc: "Terracotta and stoneware plates and bowls made for the table.",
    img: "/images/plates-brass.jpg",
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
  "Handmade in Kathmandu",
  "Gift-wrapped by hand",
  "Small batches, made in Nepal",
];

export const editorials = [
  {
    eyebrow: "Gift edit — Dashain & Tihar",
    title: "Five gifts that arrive ready to give.",
    cta: "Shop the gift edit",
    img: "/images/candle-trio.jpg",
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
    "Everything starts in our Kathmandu workshop. Candles are poured by hand, ceramics thrown on the wheel, soaps cured for six weeks and apparel cut from heavyweight cotton. Each order is wrapped in kraft paper and tied with jute before it leaves us — nothing arrives needing a gift bag.",
  stats: [
    { value: 6, suffix: "", caption: "weeks curing for every soap bar" },
    { value: 12, suffix: "", caption: "makers and artisans in the workshop" },
    { value: 1200, suffix: "", caption: "gift boxes made each season", format: true },
    { value: 7, suffix: "", caption: "days to return, no questions asked" },
  ] as const,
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
        "The cedar candle arrived wrapped in kraft paper with a handwritten note. It burned for three evenings and the jar now holds my brushes.",
      name: "Prakriti S.",
      city: "Lalitpur",
      bought: "Himalayan Cedar Candle",
    },
    {
      quote:
        "Bought the brass-rim plates for my mother and ended up ordering a second set for our own table.",
      name: "Anish T.",
      city: "Kathmandu",
      bought: "Brass-Rim Dinner Plates",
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
        "Ordered on a Tuesday, delivered Thursday inside the valley, and the bowls were wrapped properly. No chips.",
      name: "Bikash M.",
      city: "Kathmandu",
      bought: "Stoneware Gift Bowls",
    },
  ],
};

export const lookbook = {
  eyebrow: "( Lookbook — Heritage )",
  title: "Kept, not replaced",
  copy:
    "Heavyweight tees, retro shirts and the pieces they get given with — shot over one weekend in Patan, everything still in the same box it arrived in.",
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
    },
    {
      category: "Care",
      read: "3 min",
      title: "How to make a candle burn evenly",
      excerpt:
        "The first burn decides everything. Trim the wick, wait for the full pool, and it will never tunnel.",
      img: "/images/candle-cedar.jpg",
    },
    {
      category: "Style",
      read: "4 min",
      title: "Wearing a heavyweight tee three ways",
      excerpt:
        "Layered under a retro shirt, alone with trousers, or under a jacket — same tee, three different outfits.",
      img: "/images/product-chalk.jpg",
    },
  ],
};

export const instagram = {
  label: "( @giftheritagenepal )",
  title: "Worn, lit, given",
  copy: "Tag #GiftHeritageNepal to be featured.",
  cta: "Follow on Instagram",
  tiles: [
    { img: "/images/candle-rose.jpg", handle: "@aashma.creates" },
    { img: "/images/model-a.jpg", handle: "@rohit.wears" },
    { img: "/images/soap-rose.jpg", handle: "@sneha.r" },
    { img: "/images/plates-brass.jpg", handle: "@thejalmess" },
    { img: "/images/lamp-copper.jpg", handle: "@korala.studio" },
    { img: "/images/product-chalk.jpg", handle: "@bikash.m" },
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
      links: ["About", "Lookbook", "Journal", "Stockists"],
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
      links: ["Thamel, Kathmandu 44600", "Nepal", "hello@giftheritagenepal.com"],
    },
  ],
  legal: ["Privacy", "Terms"],
};
