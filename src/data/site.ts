import { bestsellers, brand, categories, journal, newArrivals, type Product } from "./home";

/**
 * The rest of the site's content for Gift Heritage Nepal. `home.ts` stays the
 * homepage's source of truth; this file adds the catalogue, article bodies and
 * the link map behind the chrome.
 */

export type NavLink = { label: string; href: string; external?: boolean };

export const navLinks: NavLink[] = [
  { label: "Shop", href: "/shop" },
  { label: "Gifts", href: "/shop?filter=gift" },
  { label: "Lookbook", href: "/lookbook" },
  { label: "Journal", href: "/journal" },
  { label: "About", href: "/about" },
];

export const navLinksRight: NavLink[] = [
  { label: "Help", href: "/help" },
];

/** Prices are stored as display strings ("Rs 1,850"); this parses them back. */
export function parsePrice(price: string) {
  return Number(price.replace(/[^0-9.]/g, "")) || 0;
}

export function formatPrice(value: number) {
  return `Rs ${value.toLocaleString("en-IN")}`;
}

export const FREE_SHIPPING_THRESHOLD = 5000;
export const SHIPPING_FEE = 150;

/**
 * Delivery is charged on the product value (before any discount), and waived
 * once the order is *over* Rs 5,000 — Rs 5,000 exactly still pays Rs 150, the
 * same way the announcement bar reads.
 */
export function deliveryChargeFor(productValue: number) {
  return productValue > FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
}

/** De-duplicated catalogue: new arrivals first, then bestsellers. */
export const allProducts: Product[] = (() => {
  const seen = new Set<string>();
  return [...newArrivals, ...bestsellers].filter((p) => {
    if (seen.has(p.slug)) return false;
    seen.add(p.slug);
    return true;
  });
})();

// Old product links and saved bags still resolve after the catalogue refresh.
// These demo entries are not claims about the new bowls or candle jars.
export const legacyProducts: Record<string, { slug: string; title: string }> = {
  "terracotta-serving-bowl": { slug: "premium-serving-bowl", title: "Terracotta Serving Bowl" },
  "brass-rim-plates": { slug: "premium-candle-jar", title: "Brass-Rim Dinner Plates — Set of 2" },
  "stoneware-gift-bowls": { slug: "aesthetic-gift-bowls", title: "Stoneware Gift Bowls — Pair" },
};

export function getProduct(slug: string) {
  const currentSlug = legacyProducts[slug]?.slug ?? slug;
  return allProducts.find((p) => p.slug === currentSlug);
}

export type ProductDetail = {
  description: string;
  sizes: string[];
  gallery: string[];
  details: { label: string; value: string }[];
};

const APPAREL_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];

/**
 * Copy is written per category: candles and bowls/jars avoid unverified
 * material or care claims. Apparel is the only category with sizes.
 */
export function getProductDetail(product: Product): ProductDetail {
  const index = allProducts.findIndex((p) => p.slug === product.slug);
  const sku = `GHN-${String(index + 1).padStart(3, "0")}`;
  const gallery = [product.img, product.imgHover, product.img].filter(
    (src, i, arr) => arr.indexOf(src) === i
  );

  switch (product.category) {
    case "Candles":
      return {
        description: `Hand-poured in small batches, ${product.name} is made for gifting. Follow the care instructions supplied with your candle and its jar.`,
        sizes: [],
        gallery,
        details: [
          { label: "Type", value: "Scented candle" },
          { label: "Jar", value: "Premium candle jar" },
          { label: "Gift wrap", value: "Wrapped by hand" },
          { label: "Care", value: "Follow the supplied care instructions" },
          { label: "SKU", value: sku },
        ],
      };
    case "Bowls & Jars": {
      const isJar = product.slug === "premium-candle-jar";
      const type = isJar
        ? "Candle jar"
        : product.slug === "aesthetic-gift-bowls"
          ? "Pair of bowls"
          : "Serving bowl";
      return {
        description: isJar
          ? `${product.name} is a premium candle jar offering selected with gifting in mind. Its image illustrates a possible style only; please confirm the actual item and contents before ordering.`
          : `${product.name} brings an aesthetic touch to the table or a gift box. Chosen for its considered shape and everyday appeal, it arrives wrapped and ready to give.`,
        sizes: [],
        gallery,
        details: [
          { label: "Type", value: type },
          { label: "Gift wrap", value: "Wrapped by hand" },
          { label: "Care", value: "Confirm material and suitability before use" },
          { label: "SKU", value: sku },
        ],
      };
    }
    case "Soaps":
      return {
        description: `Cold-process ${product.name.toLowerCase()}, made with locally sourced oils and cured for six weeks so the bar lasts. Wrapped in kraft paper with a jute tie — nothing plastic, nothing you need to re-wrap before giving it.`,
        sizes: [],
        gallery,
        details: [
          { label: "Oils", value: "Coconut, olive, castor" },
          { label: "Scent", value: "Essential oils only" },
          { label: "Weight", value: "Approx. 110g" },
          { label: "Cure", value: "Six weeks, air dried" },
          { label: "Made", value: "Bhaktapur, Nepal" },
          { label: "SKU", value: sku },
        ],
      };
    case "Lighting":
      return {
        description: `${product.name} is hammered by hand, which is why no two catch the light in quite the same way. Wired for Nepal's 220V supply with a fabric-covered cable and an inline switch, and shipped with a warm 4W LED bulb.`,
        sizes: [],
        gallery,
        details: [
          { label: "Material", value: "Hand-hammered copper" },
          { label: "Fitting", value: "E27, 220–240V" },
          { label: "Bulb", value: "4W warm LED included" },
          { label: "Cable", value: "1.8m fabric cord, inline switch" },
          { label: "Made", value: "Patan, Nepal" },
          { label: "SKU", value: sku },
        ],
      };
    default:
      return {
        description: `Cut from 280gsm heavyweight cotton jersey and garment-dyed after the seams are sewn, so the colour sits deeper in the stitching and the body softens with the first wash. ${product.name} is finished with a ribbed collar that holds its shape and a boxy body that sits away from the waist.`,
        sizes: APPAREL_SIZES,
        gallery,
        details: [
          { label: "Fabric", value: "280gsm heavyweight cotton" },
          { label: "Dye", value: "Garment-dyed, small batch" },
          { label: "Fit", value: "Boxy, true to size" },
          { label: "Care", value: "Wash cold inside out, dry flat" },
          { label: "SKU", value: sku },
        ],
      };
  }
}

export type Article = {
  slug: string;
  category: string;
  read: string;
  title: string;
  excerpt: string;
  img: string;
  date: string;
  conceptImage?: boolean;
  body: { heading?: string; paragraphs: string[] }[];
};

export const articles: Article[] = [
  {
    slug: "gifting-handmade",
    category: "Gifting",
    read: journal.items[0].read,
    title: journal.items[0].title,
    excerpt: journal.items[0].excerpt,
    img: journal.items[0].img,
    date: "12 December 2026",
    body: [
      { paragraphs: [journal.items[0].excerpt] },
      {
        heading: "Give the thing, not the category",
        paragraphs: [
          "A candle is a safe gift, which is exactly why a badly chosen one says nothing. The version that lands is specific: cedar rather than 'woodsmoke', a scent you have tried and can recommend.",
          "The same logic works for aesthetic bowls and premium candle jars. One carefully chosen piece says more than a set bought just to fill a box, and it is a gift they can keep in sight.",
        ],
      },
      {
        heading: "Why the wrapping matters",
        paragraphs: [
          "A gift that arrives needing tape and a bag from you is a chore, not a present. Everything from the workshop leaves in kraft paper tied with jute, with a blank card inside so you can write on it — the box is part of the object.",
          "It is also the cheapest part to get right. Plastic-free wrapping costs us very little and is the thing customers mention most often in reviews.",
        ],
      },
      {
        heading: "If you truly do not know them",
        paragraphs: [
          "Soap and candles are the two safest categories, and both are in the gift edit. If they have a home they care about, consider an aesthetic bowl or a premium candle jar. If they wear the same tee until it gives up, apparel.",
          "And if it is wrong: seven days, unworn or unburned, no questions asked.",
        ],
      },
    ],
  },
  {
    slug: "candle-care",
    category: "Care",
    read: journal.items[1].read,
    title: journal.items[1].title,
    excerpt: journal.items[1].excerpt,
    img: journal.items[1].img,
    date: "4 December 2026",
    conceptImage: true,
    body: [
      { paragraphs: [journal.items[1].excerpt] },
      {
        heading: "The first burn decides it",
        paragraphs: [
          "On the first lighting, follow the candle's own care label and allow enough time for the wax to melt evenly across the surface. This can help prevent a tunnel forming down the middle.",
          "Before each use, trim the wick as directed on the label. Different waxes, wicks and jars need different care, so check the instructions supplied with yours.",
        ],
      },
      {
        heading: "Keep it out of draughts",
        paragraphs: [
          "An open window or a ceiling fan will push the flame sideways, which burns one side faster and leaves a lopsided pool. A still corner is worth more than any accessory.",
          "Follow the candle's care guidance and never leave a lit candle unattended. Let the jar cool completely before handling it.",
        ],
      },
      {
        heading: "When the wax runs out",
        paragraphs: [
          "If your candle jar is suitable for reuse, let it cool completely and follow its care guidance before cleaning or repurposing it. Do not assume every jar can be reused in the same way.",
        ],
      },
    ],
  },
  {
    slug: "heavyweight-tee-three-ways",
    category: "Style",
    read: journal.items[2].read,
    title: journal.items[2].title,
    excerpt: journal.items[2].excerpt,
    img: journal.items[2].img,
    date: "27 November 2026",
    body: [
      { paragraphs: [journal.items[2].excerpt] },
      {
        heading: "Alone, with a wide trouser",
        paragraphs: [
          "The boxy cut is the point: worn with a wide-leg trouser it balances the volume instead of fighting it. Tuck the front hem only — just enough to show the waistband, not enough to look tucked in.",
          "Keep the shoes flat. A heavyweight tee with a chunky sole reads top-heavy.",
        ],
      },
      {
        heading: "Under a retro shirt",
        paragraphs: [
          "Open the shirt fully, wear the tee underneath in a lighter tone, and let one collar show over the other rather than both. If the shirt is patterned, the tee should be plain — off white and washed black are the two that never compete.",
        ],
      },
      {
        heading: "Under a jacket, with sleeves rolled",
        paragraphs: [
          "The 280gsm weight means the sleeve holds a double roll without sliding down, which thinner cotton cannot do. Roll twice to the elbow, and let the cuff sit just above the jacket cuff.",
          "Wash cold, dry flat, and it will still be the tee you reach for in three years.",
        ],
      },
    ],
  },
];

export function getArticle(slug: string) {
  return articles.find((a) => a.slug === slug);
}

export const lookbookShots: { img: string; caption: string; credit: string; conceptImage?: boolean }[] = [
  {
    img: "/images/model-a.jpg",
    caption: "Chapter 03 — Heritage",
    credit: "Shot in Patan over one weekend",
  },
  {
    img: "/images/lookbook.jpg",
    caption: "The apparel line",
    credit: "Heavyweight tees and retro shirting",
  },
  {
    img: "/images/glass-candle-trio.jpg",
    caption: "The gift table",
    credit: "Illustrative concept — candles and gift wrap",
    conceptImage: true,
  },
  {
    img: "/images/aesthetic-gift-bowls.jpg",
    caption: "Aesthetic gift bowls",
    credit: "Illustrative concept — a pair of bowls",
    conceptImage: true,
  },
  {
    img: "/images/lamp-copper.jpg",
    caption: "Copper table lamp",
    credit: "Hammered by hand, no two alike",
  },
];

/** Footer columns with real destinations. */
export const footerColumns: { title: string; links: NavLink[] }[] = [
  {
    title: "Shop",
    links: [
      { label: "All products", href: "/shop" },
      { label: "New arrivals", href: "/shop?filter=new" },
      { label: "Gift boxes", href: "/shop?filter=gift" },
      { label: "Next release", href: "/#next-drop" },
    ],
  },
  {
    title: "Brand",
    links: [
      { label: "About", href: "/about" },
      { label: "Lookbook", href: "/lookbook" },
      { label: "Journal", href: "/journal" },
    ],
  },
  {
    title: "Help",
    links: [
      { label: "Help & FAQ", href: "/help" },
      { label: "Size guide", href: "/help#sizing" },
      { label: "Contact", href: "/help#contact" },
      { label: "Shipping & returns", href: "/help#shipping" },
    ],
  },
  {
    title: "Follow",
    links: [
      { label: "Instagram", href: "https://instagram.com", external: true },
      { label: "TikTok", href: "https://tiktok.com", external: true },
      { label: "YouTube", href: "https://youtube.com", external: true },
      { label: "Pinterest", href: "https://pinterest.com", external: true },
    ],
  },
  {
    title: "Studio",
    links: [
      { label: brand.address, href: "/about" },
      { label: brand.email, href: `mailto:${brand.email}` },
    ],
  },
];

export const legalPages: Record<string, { title: string; updated: string; body: string[] }> = {
  privacy: {
    title: "Privacy",
    updated: "12 December 2026",
    body: [
      "This is a demonstration storefront. It stores nothing about you on a server: the bag is kept in your browser's local storage, and the newsletter form does not transmit your address anywhere.",
      "No analytics, advertising or third-party tracking scripts are loaded. The only requests the page makes are for its own fonts, images and scripts.",
      "If this were the live shop, this page would describe what Gift Heritage Nepal Pvt. Ltd. collects, why, how long it is kept, and how to ask for a copy or deletion. It would name a data protection contact and set out your rights under Nepal's Privacy Act.",
    ],
  },
  terms: {
    title: "Terms",
    updated: "12 December 2026",
    body: [
      "This is a demonstration storefront built to show a design, not a shop. Nothing can be bought here, no payment is taken, and no order is formed by using it.",
      "Product names, prices and statistics are placeholders for the demo. If this were the live shop, this page would carry the terms of sale: pricing and VAT, delivery and risk, cancellation and returns, liability, and the governing law of Nepal.",
    ],
  },
};

export const helpSections = [
  {
    id: "sizing",
    title: "Size guide",
    body: "Apparel is cut boxy and true to size. If you are between sizes and want the dropped shoulder to sit as intended, take the larger one. Candles, bowls, candle jars, soaps and lights are offered as one size. For bowl or jar specifications, ask us before ordering.",
    table: {
      head: ["Size", "Chest", "Length", "Sleeve"],
      rows: [
        ["XS", "52cm", "66cm", "21cm"],
        ["S", "55cm", "68cm", "22cm"],
        ["M", "58cm", "70cm", "23cm"],
        ["L", "61cm", "72cm", "24cm"],
        ["XL", "64cm", "74cm", "25cm"],
        ["XXL", "67cm", "76cm", "26cm"],
      ],
    },
  },
  {
    id: "shipping",
    title: "Shipping & returns",
    body: "Delivery inside Kathmandu Valley is free on orders over Rs 5,000, otherwise Rs 150, dispatched within two working days. Rest of Nepal is Rs 350 by courier, three to five days. International shipping is quoted at checkout. Returns are open for seven days — unworn, unburned, unopened, no questions asked.",
  },
  {
    id: "contact",
    title: "Contact",
    body: `Questions about a gift, a size or a bulk order: email ${brand.email} and you will get a reply within one working day. The studio is open Sunday to Friday, 10:00–18:00, in ${brand.address}. Bowl and candle-jar images are illustrative concepts, not product photos; ask us to confirm availability, materials and care before ordering.`,
  },
];

export const shopFilters: { label: string; value: string }[] = [
  { label: "All", value: "" },
  ...categories.map((c) => ({ label: c.title, value: c.slug })),
];

export function productCategorySlug(product: Product) {
  return categories.find((c) => c.title === product.category)?.slug ?? "";
}
