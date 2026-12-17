import { bestsellers, brand, categories, journal, newArrivals, type Product } from "./home";

/**
 * The rest of the site's content. `home.ts` stays the homepage's source of
 * truth; this file adds the catalogue, article bodies and the link map that
 * turns the previously dead `href="#"` anchors into real routes.
 */

export type NavLink = { label: string; href: string; external?: boolean };

export const navLinks: NavLink[] = [
  { label: "Shop", href: "/shop" },
  { label: "Drops", href: "/shop?drop=core-batch" },
  { label: "Lookbook", href: "/lookbook" },
  { label: "Journal", href: "/journal" },
  { label: "About", href: "/about" },
];

export const navLinksRight: NavLink[] = [
  { label: "Help", href: "/help" },
  { label: "Stockists", href: "/about#stockists" },
];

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

const modelShots = ["/images/model-a.jpg", "/images/model-b.jpg"];

export type ProductDetail = {
  description: string;
  sizes: string[];
  gallery: string[];
  details: { label: string; value: string }[];
};

/** Per-product copy, with sensible defaults so every slug has a full page. */
export function getProductDetail(product: Product): ProductDetail {
  const index = allProducts.findIndex((p) => p.slug === product.slug);
  const isPack = product.category === "Multipacks";

  return {
    description: isPack
      ? "Three tees, one price. Cut from the same heavyweight jersey and garment-dyed as a finished piece, so each one takes colour slightly differently — no two packs are identical."
      : `Cut from 280gsm heavyweight jersey and garment-dyed after the seams are sewn, so the colour sits deeper in the stitching and the body softens with the first wash. ${product.name} is finished with a ribbed collar that holds its shape and a boxy body that sits away from the waist.`,
    sizes: isPack ? ["S", "M", "L", "XL"] : ["XS", "S", "M", "L", "XL", "XXL"],
    gallery: [...new Set([product.img, product.imgHover, modelShots[index % modelShots.length]])],
    details: [
      { label: "Fabric", value: isPack ? "280gsm compact jersey" : "280gsm heavyweight jersey" },
      { label: "Dye", value: "Garment-dyed, small batch" },
      { label: "Fit", value: isPack ? "Classic, three-pack" : "Boxy, true to size" },
      { label: "Care", value: "Wash cold inside out, dry flat" },
      { label: "Made", value: "Portugal" },
      { label: "SKU", value: `BT-${String(index + 1).padStart(3, "0")}` },
    ],
  };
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

export const articles: Article[] = journal.items.map((item, i) => ({
  slug: ["winter-2026-trends", "what-to-wear-with-rust", "layering-a-tee"][i],
  category: item.category,
  read: item.read,
  title: item.title,
  excerpt: item.excerpt,
  img: item.img,
  date: ["12 December 2026", "4 December 2026", "27 November 2026"][i],
  body: [
    {
      paragraphs: [item.excerpt],
    },
    {
      heading: "Start with the fabric",
      paragraphs: [
        "Heavyweight jersey behaves differently from the thin cotton most tees are cut from. At 280gsm the body holds a shape of its own, which means it hangs rather than clings — and it keeps that shape through a wash cycle that would flatten a lighter cloth.",
        "Garment dyeing goes one step further: the piece is cut and sewn first, then dyed as a finished garment. The seams take more colour than the panels, so the stitching reads darker and the whole thing looks worn-in from the first wear rather than the fiftieth.",
      ],
    },
    {
      heading: "Keep the palette narrow",
      paragraphs: [
        "Chalk, ink, mud and rust cover almost every outfit you'd want to build without any of them fighting another. Pick two and let the third be the accent — a rust tee under an ink jacket reads deliberate; three strong colours read like a mistake.",
        "For winter, mud and rust do the heavy lifting against dark denim. Chalk works as the base layer when the outerwear is already doing something loud.",
      ],
    },
    {
      heading: "Wear it in, not out",
      paragraphs: [
        "Wash cold, inside out, and dry flat. Heat is what shrinks a heavy tee and dulls a garment dye, so the dryer is the only real way to age one of these faster than you want to.",
        "A well-kept heavyweight tee should still be the piece you reach for in three years. That is the whole point of the weight.",
      ],
    },
  ],
}));

export function getArticle(slug: string) {
  return articles.find((a) => a.slug === slug);
}

export const lookbookShots: { img: string; caption: string; credit: string }[] = [
  {
    img: "/images/editorial-2.jpg",
    caption: "Chapter 03 — Late Hours",
    credit: "Shot after closing time, Bethnal Green",
  },
  {
    img: "/images/model-a.jpg",
    caption: "Heavyweight Tee — Chalk",
    credit: "Worn with Batch Longsleeve",
  },
  {
    img: "/images/lookbook.jpg",
    caption: "The full drop",
    credit: "Drop 01 — Core Batch",
  },
  {
    img: "/images/model-b.jpg",
    caption: "Boxy Tee — Midnight",
    credit: "Worn with Essentials 3-Pack",
  },
  {
    img: "/images/editorial-1.jpg",
    caption: "Six pieces, pigment-dyed twice",
    credit: "Drop 01 — Core Batch",
  },
];

/** Footer columns with real destinations. */
export const footerColumns: { title: string; links: NavLink[] }[] = [
  {
    title: "Shop",
    links: [
      { label: "All products", href: "/shop" },
      { label: "New arrivals", href: "/shop?filter=new" },
      { label: "Drops", href: "/shop?drop=core-batch" },
      { label: "Next drop", href: "/#next-drop" },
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
      { label: "Unit 4, 62 Wharf Road", href: "/about#stockists" },
      { label: "London E2 7JN", href: "/about#stockists" },
      { label: brand.email, href: `mailto:${brand.email}` },
    ],
  },
];

export const legalPages: Record<string, { title: string; updated: string; body: string[] }> = {
  privacy: {
    title: "Privacy",
    updated: "12 December 2026",
    body: [
      "This is a demonstration site. It stores nothing about you on a server: the bag is kept in your browser's local storage, and the newsletter form does not transmit your address anywhere.",
      "No analytics, advertising or third-party tracking scripts are loaded. The only requests the page makes are for its own fonts, images and scripts.",
      "If this were the live store, this page would describe what Batch Supply Co. collects, why, how long it keeps it, and how to ask for a copy or deletion. It would name a data protection contact and set out your rights under UK GDPR.",
    ],
  },
  terms: {
    title: "Terms",
    updated: "12 December 2026",
    body: [
      "This is a demonstration site built to show a design, not a shop. Nothing can be bought here, no payment is taken, and no order is formed by using it.",
      "Product names, prices, addresses and statistics are placeholders. Any resemblance to an existing retailer's catalogue is a consequence of the design brief, not of real stock.",
      "If this were the live store, this page would carry the terms of sale: pricing and VAT, delivery and risk, cancellation and returns, liability, and the governing law.",
    ],
  },
};

export const helpSections = [
  {
    id: "sizing",
    title: "Size guide",
    body: "Every piece is cut boxy and true to size. If you are between sizes and want the dropped shoulder to sit as intended, take the larger one. Measurements below are for the garment, not the body.",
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
    body: "Orders over £150 ship free within the UK. Everything else is £4.95, dispatched within two working days from the London studio. Returns are open for 30 days — unworn, tags on, no questions asked. Sale items are final.",
  },
  {
    id: "contact",
    title: "Contact",
    body: `Questions about a fit, an order or a wholesale enquiry: email hello@${brand.email} and you will get a reply within one working day. The studio is open Thursday to Saturday, 11:00–18:00, at Unit 4, 62 Wharf Road, London E2 7JN.`,
  },
];

export const shopFilters: { label: string; value: string }[] = [
  { label: "All", value: "" },
  ...categories.map((c) => ({ label: c.title, value: c.slug })),
];

export function productCategorySlug(product: Product) {
  return categories.find((c) => c.title === product.category)?.slug ?? "";
}

