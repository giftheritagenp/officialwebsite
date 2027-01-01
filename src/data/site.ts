import type { SerializedEditorState } from "lexical";

import { brand } from "./home";

/**
 * Site chrome and shared catalogue helpers. The catalogue itself (products,
 * collections, occasions) and the journal are read from the CMS at request
 * time — see `src/lib/grouped-catalogue.ts` and `src/lib/seo-content.ts`.
 */

export type NavLink = { label: string; href: string; external?: boolean };

export const navLinks: NavLink[] = [
  { label: "Shop", href: "/shop" },
  { label: "Collection", href: "/collection" },
  { label: "Occasions", href: "/occasions" },
  { label: "Journal", href: "/journal" },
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

export type ProductMedia = { type: "image" | "video"; src: string };

/** One size/option row from the CMS "Variants" table. `price` is the variant's
 * own price in NPR, or null when it inherits the product's base price. */
export type ProductVariant = {
  name: string;
  price: number | null;
};

export type ProductDetail = {
  description: string;
  descriptionContent?: SerializedEditorState;
  sizes: string[];
  /** Size names with their optional custom price, in CMS order. */
  variants?: ProductVariant[];
  gallery: string[];
  // CMS products retain the editor's image/video gallery order. The
  // image-only `gallery` also supplies the product's SEO image and static fallback.
  media?: ProductMedia[];
  details: { label: string; value: string }[];
};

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

/** Footer columns with real destinations. */
export const footerColumns: { title: string; links: NavLink[] }[] = [
  {
    title: "Shop",
    links: [
      { label: "All Products", href: "/shop" },
      { label: "Collection", href: "/collection" },
      { label: "Occasions", href: "/occasions" },
      { label: "New Arrivals", href: "/shop?filter=new" },
    ],
  },
  {
    title: "Brand",
    links: [
      { label: "About", href: "/about" },
      { label: "Journal", href: "/journal" },
      { label: "Giveaway 🎁", href: "/giveaway" },
    ],
  },
  {
    title: "Help",
    links: [
      { label: "Help & FAQ", href: "/help" },
      { label: "Contact", href: "/contact" },
      { label: "Shipping & Returns", href: "/help#shipping" },
    ],
  },
  {
    title: "Follow",
    links: [
      { label: "Instagram", href: brand.instagramUrl, external: true },
      { label: "Facebook", href: "https://www.facebook.com/giftheritagenp/", external: true },
      { label: "Tiktok", href: "https://www.tiktok.com/@giftheritagenepal", external: true },
      { label: "Whatsapp", href: "https://wa.me/+977976-9686192", external: true },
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

type LegalPage = {
  title: string;
  updated: string;
  intro: string;
  sections: { title: string; text: string }[];
  contactPrompt: string;
};

/** Separate, concise policies for the working storefront (not demo placeholders). */
export const legalPages: Record<string, LegalPage> = {
  privacy: {
    title: "Privacy policy",
    updated: "18 December 2026",
    intro: `At ${brand.name}, we use your details to process orders, arrange delivery and provide support.`,
    sections: [
      {
        title: "What we collect",
        text: "At checkout we collect your name, email address, phone number, city or district, preferred delivery location and full delivery address, plus a nearby landmark and delivery instructions if supplied. We store your order details and payment choice. Bank-transfer orders include the receipt you upload. When you place an order, we also save your name, email address and phone number in our staff-only customer list to help manage customer service. If you write to us, we receive the name, email, subject and message you provide.",
      },
      {
        title: "How we use it",
        text: "We use these details to process orders, check transfers, arrange delivery, maintain the staff-only customer list and respond to enquiries. We share delivery information with couriers when needed. FormSubmit handles contact messages and may retain them for up to 30 days. We do not sell your information or use enquiries for marketing.",
      },
      {
        title: "Keeping your details",
        text: "We keep order and customer contact details only as long as needed to provide service, resolve issues and meet record-keeping obligations. Payment receipts are stored privately. You can clear your local bag in your browser. Contact us to request access, correction or deletion, subject to legal retention obligations.",
      },
    ],
    contactPrompt: "To request access, correction or deletion of your information, email",
  },
  terms: {
    title: "Terms & conditions",
    updated: "18 December 2026",
    intro: `These terms apply when you shop with ${brand.legal} in Nepal.`,
    sections: [
      {
        title: "Products & orders",
        text: "Prices are in Nepalese rupees; your total is shown before you place an order. Orders are subject to availability; we will contact you if an item cannot be supplied. Ask us to confirm the item, materials and care if you are unsure.",
      },
      {
        title: "Payment & delivery",
        text: "Pay by cash on delivery, or by bank transfer when a bank QR is available at checkout. For transfers, upload a receipt; we check payment before dispatch. Delivery is Rs 150, or free when the product value is over Rs 5,000 before discounts. We estimate delivery 1–2 days after your order date (Nepal time); payment verification and courier routes can take longer, especially outside Kathmandu Valley. This is not a guaranteed arrival date.",
      },
      {
        title: "Returns & problems",
        text: "Contact us within seven days of delivery to arrange a return. Items should be unused, with clothing unworn and sealed goods unopened, in their original condition. If something arrives damaged or incorrect, tell us promptly so we can make it right. Your rights under Nepalese law remain unchanged.",
      },
    ],
    contactPrompt: "For order or policy questions, email",
  },
};

export const helpSections = [
  {
    id: "shipping",
    title: "Shipping & returns",
    body: "Delivery within Nepal is Rs 150, or free when the product value is over Rs 5,000. Our estimate is 1–2 days from the order date in Nepal time, subject to transfer verification and courier availability; destinations outside Kathmandu Valley can take longer. Ask us about destinations outside Nepal before ordering. Contact us within seven days of delivery to return unused items, with clothing unworn and sealed goods unopened, in their original condition.",
  },
  {
    id: "contact",
    title: "Contact",
    body: `Questions about a gift, a size or a bulk order: email ${brand.email} and you will get a reply within one working day. The studio is open Sunday to Friday, 10:00–18:00, in ${brand.address}. Ask us to confirm availability, materials and care before ordering.`,
  },
];
