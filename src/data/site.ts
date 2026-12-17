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
  { label: "Stockists", href: "/about#stockists" },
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

export function getProduct(slug: string) {
  return allProducts.find((p) => p.slug === slug);
}

export type ProductDetail = {
  description: string;
  sizes: string[];
  gallery: string[];
  details: { label: string; value: string }[];
};

const APPAREL_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];

/**
 * Copy is written per category rather than per product: a candle page should
 * talk about wax and burn time, a plate page about food safety. Apparel is the
 * only category with sizes.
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
        description: `Hand-poured in our Kathmandu workshop in small batches, ${product.name} is 100% soy wax with a wooden wick that crackles as it burns. The vessel is glazed stoneware — once the candle is finished, wash it out and keep it.`,
        sizes: [],
        gallery,
        details: [
          { label: "Wax", value: "100% soy, hand-poured" },
          { label: "Wick", value: "FSC wooden wick" },
          { label: "Burn time", value: "Approx. 45 hours" },
          { label: "Vessel", value: "Glazed stoneware, reusable" },
          { label: "Made", value: "Kathmandu, Nepal" },
          { label: "SKU", value: sku },
        ],
      };
    case "Tableware":
      return {
        description: `${product.name} is thrown on the wheel and finished by hand, so each piece varies slightly in glaze and weight. Fired to stoneware temperature, it is food safe, microwave safe and made to be used rather than stored.`,
        sizes: [],
        gallery,
        details: [
          { label: "Material", value: "Stoneware clay, food safe glaze" },
          { label: "Made by", value: "Wheel-thrown, hand finished" },
          { label: "Care", value: "Dishwasher safe, avoid thermal shock" },
          { label: "Finish", value: "Matte glaze, unglazed foot" },
          { label: "Made", value: "Kathmandu, Nepal" },
          { label: "SKU", value: sku },
        ],
      };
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
          { label: "Made", value: "Kathmandu, Nepal" },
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
          { label: "Made", value: "Kathmandu, Nepal" },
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
          { label: "Made", value: "Kathmandu, Nepal" },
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
          "A candle is a safe gift, which is exactly why a badly chosen one says nothing. The version that lands is specific: cedar rather than 'woodsmoke', one you have burned yourself, in a vessel they will keep on the shelf afterwards.",
          "The same logic works for ceramics. A single well-thrown bowl says more than a set of six bought to fill a box, and it survives longer than anything wrapped in cellophane.",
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
          "Soap and candles are the two safest categories, and both are in the gift edit. If they have a home they care about, tableware. If they wear the same tee until it gives up, apparel.",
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
    body: [
      { paragraphs: [journal.items[1].excerpt] },
      {
        heading: "The first burn decides it",
        paragraphs: [
          "Soy wax has a memory. Burn it for less than an hour on the first lighting and it will tunnel: a hole down the middle, wax wasted around the edge, forever. Give it two to three hours, until the melt pool reaches the rim, and it will behave for the rest of its life.",
          "Wooden wicks need a little more patience than cotton. Trim the burnt tip to about 3mm before every burn and it will crackle properly instead of smoking.",
        ],
      },
      {
        heading: "Keep it out of draughts",
        paragraphs: [
          "An open window or a ceiling fan will push the flame sideways, which burns one side faster and leaves a lopsided pool. A still corner is worth more than any accessory.",
          "Never burn for more than four hours at a time. The vessel gets hotter than the wax can dissipate, and that is when glass jars crack.",
        ],
      },
      {
        heading: "When the wax runs out",
        paragraphs: [
          "Our vessels are stoneware, so they are worth keeping. Freeze the candle for an hour, prise the remaining wax out with a blunt knife, then wash with warm soapy water. Brush pots, pen cups, small planters.",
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

export const lookbookShots: { img: string; caption: string; credit: string }[] = [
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
    img: "/images/candle-trio.jpg",
    caption: "The gift table",
    credit: "Candles, boxed and tied by hand",
  },
  {
    img: "/images/plates-brass.jpg",
    caption: "Brass-rim plates",
    credit: "Thrown and glazed in the workshop",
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
      { label: "Stockists", href: "/about#stockists" },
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
      { label: "Thamel, Kathmandu 44600", href: "/about#stockists" },
      { label: "Nepal", href: "/about#stockists" },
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
    body: "Apparel is cut boxy and true to size. If you are between sizes and want the dropped shoulder to sit as intended, take the larger one. Candles, ceramics, soaps and lights are one size — measurements are listed on each product page.",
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
    body: `Questions about a gift, a size or a bulk order: email ${brand.email} and you will get a reply within one working day. The studio is open Sunday to Friday, 10:00–18:00, at Thamel, Kathmandu 44600, Nepal.`,
  },
];

export const shopFilters: { label: string; value: string }[] = [
  { label: "All", value: "" },
  ...categories.map((c) => ({ label: c.title, value: c.slug })),
];

export function productCategorySlug(product: Product) {
  return categories.find((c) => c.title === product.category)?.slug ?? "";
}
