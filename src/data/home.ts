/**
 * Homepage content — placeholder brand ("BATCH®") and neutralised copy,
 * slots/dimensions match the reference 1:1.
 */

export const brand = {
  name: "BATCH®",
  wordmark: "BATCH",
  legal: "Batch Supply Co.",
  email: "hello@batch.example",
  instagramHandle: "@batch.studio",
  hashtag: "#WornInBatch",
};

export const announcements = [
  "Free UK shipping on orders over £150",
  "Drop 01 — Core Batch — lands Friday 10:00 GMT",
  "Garment-dyed in small batches",
  "30-day returns, no questions",
  "Join the list for early access",
];

export const nav = {
  left: ["Shop", "Drops", "Lookbook", "Journal", "About"],
  right: ["Help", "Stockists"],
};

export const hero = {
  eyebrow: "( Drop 01 — Core Batch )",
  title: "Built to wear.",
  ctaPrimary: "Shop the drop",
  ctaSecondary: "Explore the drop",
  meta: [
    "FW26 / Chapter 03",
    "280gsm cotton",
    "Pigment-dyed twice",
    "Made in small batches",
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
};

export const newArrivals: Product[] = [
  {
    slug: "pigment-box-tee-chalk",
    name: "Pigment Box Tee — Chalk White",
    category: "Tees",
    price: "£68",
    img: "/images/product-chalk.jpg",
    imgHover: "/images/model-a.jpg",
    featured: true,
  },
  {
    slug: "pigment-box-tee-black",
    name: "Pigment Box Tee — Washed Black",
    category: "Tees",
    price: "£68",
    img: "/images/product-black.jpg",
    imgHover: "/images/model-b.jpg",
  },
  {
    slug: "batch-longsleeve-ink",
    name: "Batch Longsleeve — Ink",
    category: "Longsleeves",
    price: "£88",
    img: "/images/product-ink.jpg",
    imgHover: "/images/model-b.jpg",
  },
  {
    slug: "garment-tee-mud",
    name: "Garment Tee — Mud",
    category: "Tees",
    price: "£74",
    img: "/images/product-mud.jpg",
    imgHover: "/images/model-a.jpg",
  },
  {
    slug: "garment-tee-rust",
    name: "Garment Tee — Rust",
    category: "Tees",
    price: "£74",
    img: "/images/product-rust.jpg",
    imgHover: "/images/model-a.jpg",
  },
];

export const bestsellers: Product[] = [
  {
    slug: "heavyweight-tee-optic",
    name: "Heavyweight Tee — Optic White",
    category: "Tees",
    price: "£58",
    img: "/images/product-chalk.jpg",
    imgHover: "/images/model-a.jpg",
  },
  {
    slug: "boxy-tee-midnight",
    name: "Boxy Tee — Midnight",
    category: "Tees",
    price: "£64",
    img: "/images/product-black.jpg",
    imgHover: "/images/model-b.jpg",
  },
  {
    slug: "essentials-3-pack",
    name: "Essentials 3-Pack — Black / White / Sand",
    category: "Multipacks",
    price: "£140",
    img: "/images/cat-multipacks.jpg",
    imgHover: "/images/product-chalk.jpg",
  },
  {
    slug: "heavyweight-tee-black",
    name: "Heavyweight Tee — Washed Black",
    category: "Tees",
    price: "£58",
    img: "/images/product-black.jpg",
    imgHover: "/images/model-b.jpg",
  },
  {
    slug: "batch-longsleeve-chalk",
    name: "Batch Longsleeve — Chalk",
    category: "Longsleeves",
    price: "£88",
    img: "/images/product-chalk.jpg",
    imgHover: "/images/model-a.jpg",
  },
  {
    slug: "heavyweight-tee-olive",
    name: "Heavyweight Tee — Olive",
    category: "Tees",
    price: "£58",
    img: "/images/product-mud.jpg",
    imgHover: "/images/model-a.jpg",
  },
  {
    slug: "heavyweight-tee-bone",
    name: "Heavyweight Tee — Bone",
    category: "Tees",
    price: "£58",
    img: "/images/product-chalk.jpg",
    imgHover: "/images/model-b.jpg",
  },
  {
    slug: "boxy-tee-moss",
    name: "Boxy Tee — Moss",
    category: "Tees",
    price: "£64",
    img: "/images/product-mud.jpg",
    imgHover: "/images/model-a.jpg",
  },
  {
    slug: "boxy-tee-stone",
    name: "Boxy Tee — Stone",
    category: "Tees",
    price: "£64",
    img: "/images/product-rust.jpg",
    imgHover: "/images/model-b.jpg",
  },
  {
    slug: "boxy-tee-ecru",
    name: "Boxy Tee — Ecru",
    category: "Tees",
    price: "£64",
    img: "/images/product-chalk.jpg",
    imgHover: "/images/model-a.jpg",
  },
];

export const categories = [
  {
    slug: "tees",
    title: "Tees",
    desc: "Heavyweight short sleeves in relaxed and regular cuts.",
    img: "/images/cat-tees.jpg",
  },
  {
    slug: "longsleeves",
    title: "Longsleeves",
    desc: "Garment-dyed longsleeves for cold mornings and late sets.",
    img: "/images/cat-longsleeves.jpg",
  },
  {
    slug: "multipacks",
    title: "Multipacks",
    desc: "Everyday blanks, bundled and priced to wear on repeat.",
    img: "/images/cat-multipacks.jpg",
  },
];

export const stripMarquee = [
  "Garment-dyed in small batches",
  "Built to wear",
  "280gsm or nothing",
];

export const editorials = [
  {
    eyebrow: "Drop 01 — Core Batch",
    title: "Six pieces, pigment-dyed twice.",
    cta: "Discover the drop",
    img: "/images/editorial-1.jpg",
  },
  {
    eyebrow: "Lookbook — Late Hours",
    title: "Chapter 03, shot after closing time.",
    cta: "View the lookbook",
    img: "/images/editorial-2.jpg",
  },
];

export const process = {
  label: "( The process )",
  statement:
    "Every tee is cut and sewn first, then dyed as a finished garment. The seams hold more colour, the body softens over time, and no two pieces leave the studio quite the same.",
  stats: [
    { value: 280, suffix: "", caption: "gsm cotton jersey, heavier than most" },
    { value: 2, suffix: "", caption: "dye baths for every Core Batch piece" },
    { value: 1200, suffix: "", caption: "pieces per drop, then it is gone", format: true },
    { value: 30, suffix: "", caption: "days to return, no questions asked" },
  ] as const,
};

export const reviews = {
  label: "( Reviews )",
  title: "Worn, washed, rated.",
  rating: 4.9,
  ratingCaption: "average rating",
  count: 428,
  countCaption: "verified reviews",
  items: [
    {
      quote:
        "Heaviest tee I own and it still drapes properly. Three washes in and the colour only gets better.",
      name: "Maya R.",
      city: "London",
      bought: "Pigment Box Tee — Washed Black",
    },
    {
      quote:
        "Boxy without looking like a tent. Sized as the guide said and it sits right on the belt.",
      name: "Daniel O.",
      city: "Manchester",
      bought: "Boxy Tee — Midnight",
    },
    {
      quote:
        "The rust is even better in person. Every piece in the drop looks slightly different, which is the point.",
      name: "Aiko T.",
      city: "Osaka",
      bought: "Garment Tee — Rust",
    },
    {
      quote:
        "Bought the 3-pack to try them out. Ordered a second one a week later. Enough said.",
      name: "Sam K.",
      city: "Bristol",
      bought: "Essentials 3-Pack",
    },
    {
      quote:
        "Ribbed cuffs that actually stay put. I wear it under every tee I have, all winter.",
      name: "Lena M.",
      city: "Berlin",
      bought: "Batch Longsleeve — Ink",
    },
    {
      quote:
        "Arrived in two days, packed in paper with no plastic. The collar has not stretched at all.",
      name: "Jordan P.",
      city: "New York",
      bought: "Heavyweight Tee — Optic White",
    },
  ],
};

export const lookbook = {
  eyebrow: "( Lookbook — Chapter 03 )",
  title: "Late hours",
  copy: "Eight looks shot between closing time and the last train home. Everything in the frame is from the new drop.",
  cta: "View the lookbook",
  img: "/images/lookbook.jpg",
};

export const journal = {
  label: "( Style notes )",
  title: "Journal",
  cta: "All guides",
  items: [
    {
      category: "Trends",
      read: "5 min",
      title: "Five streetwear trends for winter 2026",
      excerpt:
        "Washed colour, boxy shapes and earth tones: what the street wears this season, and how to get it.",
      img: "/images/journal-1.jpg",
    },
    {
      category: "Pairing",
      read: "3 min",
      title: "What to wear with a rust tee",
      excerpt:
        "Rust is the colour of the season. Five pairings that always work and two to skip.",
      img: "/images/journal-2.jpg",
    },
    {
      category: "How to wear",
      read: "4 min",
      title: "How to layer a tee over a longsleeve",
      excerpt:
        "Three rules for the layered look, and three combinations that are ready to wear.",
      img: "/images/journal-3.jpg",
    },
  ],
};

export const instagram = {
  label: "( @batch.studio )",
  title: "Worn in the wild",
  copy: "Tag #WornInBatch to be featured.",
  cta: "Follow on Instagram",
  tiles: [
    { img: "/images/model-a.jpg", handle: "@noor.wears" },
    { img: "/images/product-rust.jpg", handle: "@dan.o" },
    { img: "/images/model-b.jpg", handle: "@aiko_t" },
    { img: "/images/product-chalk.jpg", handle: "@sam.kerr" },
    { img: "/images/product-ink.jpg", handle: "@lena.mk" },
    { img: "/images/product-mud.jpg", handle: "@jordanp" },
  ],
};

export const nextDrop = {
  eyebrow: "( Drop 02 — Next Batch )",
  title: "Next drop. 300 pieces. No restock.",
  copy: "Get on the list and we’ll send the link an hour before it goes public.",
  cta: "Join the waitlist",
};

export const newsletter = {
  label: "( Newsletter )",
  title: "Get first look at the next batch.",
  cta: "Join the list",
  note: "Early access, restocks and the odd mixtape. No spam.",
};

export const footer = {
  columns: [
    {
      title: "Shop",
      links: ["All products", "New arrivals", "Drops", "Next drop"],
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
      links: [
        "Unit 4, 62 Wharf Road",
        "London E2 7JN",
        "hello@batch.example",
      ],
    },
  ],
  legal: ["Privacy", "Terms"],
};
