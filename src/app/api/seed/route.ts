import fs from "fs/promises";
import path from "path";

import config from "@payload-config";
import { getPayload } from "payload";
import { NextResponse } from "next/server";

import { allProducts, getProductDetail, parsePrice } from "@/data/site";
import { announcements, bestsellers, categories } from "@/data/home";


/** Minimal Lexical document for a single paragraph. */
const paragraph = (text: string) => ({
  root: {
    type: "root",
    format: "" as const,
    indent: 0,
    version: 1,
    direction: null as null,
    children: [
      {
        type: "paragraph",
        version: 1,
        format: "" as const,
        indent: 0,
        direction: null as null,
        textFormat: 0,
        children: [
          { type: "text", version: 1, detail: 0, format: 0, mode: "normal", style: "", text },
        ],
      },
    ],
  },
});

const OCCASIONS = [
  ["dashain", "Dashain", "The biggest festival of the year — gifts that travel well."],
  ["tihar", "Tihar", "Lights, sweets and something to keep."],
  ["weddings", "Weddings", "For the couple, and for everyone who helped."],
  ["housewarming", "Housewarming", "Useful things for a new home."],
  ["birthdays", "Birthdays", "Small, considered, easy to wrap."],
  ["corporate", "Corporate", "Bulk gifting with a Nepali hand."],
];

const GUEST = [
  "House of Patan",
  "Himalayan Scent Co.",
  "Dhaka Weaves",
  "Kathmandu Clay Studio",
];

/**
 * Seeds the CMS from the storefront's own catalogue. Idempotent: running it a
 * second time tops up anything missing without duplicating records.
 */
export async function POST(request: Request) {
  const token = request.headers.get("x-seed-token");
  const expected = process.env.SEED_TOKEN ?? "dev-seed-token";
  if (token !== expected) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payload = await getPayload({ config });
  const report: Record<string, number> = {};

  // ---- admin user -------------------------------------------------------
  const users = await payload.find({ collection: "users", limit: 1 });
  if (users.totalDocs === 0) {
    await payload.create({
      collection: "users",
      data: {
        email: process.env.SEED_ADMIN_EMAIL ?? "hello@giftheritagenepal.com",
        password: process.env.SEED_ADMIN_PASSWORD ?? "Heritage@2026",
        name: "Store owner",
        role: "admin",
      },
    });
    report.users = 1;
  }

  // ---- media ------------------------------------------------------------
  const imagesDir = path.join(process.cwd(), "public/images");
  const files = (await fs.readdir(imagesDir)).filter((f) => f.endsWith(".jpg"));
  const mediaByFile: Record<string, number | string> = {};
  const existingMedia = await payload.find({ collection: "media", limit: 200 });
  for (const doc of existingMedia.docs) {
    mediaByFile[doc.filename ?? ""] = doc.id;
  }
  let mediaCreated = 0;
  for (const file of files) {
    if (mediaByFile[file]) continue;
    const data = await fs.readFile(path.join(imagesDir, file));
    const created = await payload.create({
      collection: "media",
      data: { alt: file.replace(/\.jpg$/, "").replace(/-/g, " ") },
      file: { data, mimetype: "image/jpeg", name: file, size: data.byteLength },
    });
    mediaByFile[file] = created.id;
    mediaCreated += 1;
  }
  report.media = mediaCreated;

  // ---- collections ------------------------------------------------------
  const collectionIds: Record<string, number | string> = {};
  for (const category of categories) {
    const found = await payload.find({
      collection: "product-collections",
      where: { slug: { equals: category.slug } },
      limit: 1,
    });
    if (found.docs[0]) {
      collectionIds[category.title] = found.docs[0].id;
      continue;
    }
    const created = await payload.create({
      collection: "product-collections",
      data: {
        title: category.title,
        slug: category.slug,
        description: category.desc,
        image: mediaByFile[path.basename(category.img)] ?? undefined,
      },
    });
    collectionIds[category.title] = created.id;
  }
  report.collections = categories.length;

  // ---- occasions --------------------------------------------------------
  const occasionIds: (number | string)[] = [];
  for (const [slug, title, description] of OCCASIONS) {
    const found = await payload.find({
      collection: "occasions",
      where: { slug: { equals: slug } },
      limit: 1,
    });
    if (found.docs[0]) {
      occasionIds.push(found.docs[0].id);
      continue;
    }
    const created = await payload.create({
      collection: "occasions",
      data: { title, slug, description },
    });
    occasionIds.push(created.id);
  }
  report.occasions = OCCASIONS.length;

  // ---- products ---------------------------------------------------------
  const bestsellerSlugs = new Set(bestsellers.map((p) => p.slug));
  let productsCreated = 0;
  for (const [index, product] of allProducts.entries()) {
    const found = await payload.find({
      collection: "products",
      where: { "meta.slug": { equals: product.slug } },
      limit: 1,
    });
    if (found.docs[0]) continue;

    const detail = getProductDetail(product);
    const price = parsePrice(product.price);
    const isApparel = product.category === "Apparel";
    const gallery = detail.gallery
      .map((src) => mediaByFile[path.basename(src)])
      .filter(Boolean)
      .map((image) => ({ image }));

    await payload.create({
      collection: "products",
      data: {
        title: product.name,
        sku: `GHN-${String(index + 1).padStart(3, "0")}`,
        meta: {
          metaTitle: `${product.name} — Gift Heritage Nepal`,
          metaDescription: detail.description.slice(0, 155),
          excerpt: detail.description.split(". ")[0].slice(0, 120) + ".",
          slug: product.slug,
        },
        story: {
          description: paragraph(detail.description),
          gallery,
        },
        pricing: {
          price,
          compareAtPrice: index % 4 === 0 ? Math.round(price * 1.2) : undefined,
          stock: 4 + ((index * 7) % 26),
          lowStockThreshold: 5,
        },
        variants: isApparel
          ? ["S", "M", "L", "XL"].map((size, i) => ({
              name: size,
              sku: `GHN-${String(index + 1).padStart(3, "0")}-${size}`,
              price,
              stock: 2 + ((index + i) % 6),
            }))
          : [{ name: "Default", sku: `GHN-${String(index + 1).padStart(3, "0")}-D`, price, stock: 10 }],
        dimensions: {
          length: 12 + (index % 6),
          width: 10 + (index % 5),
          height: 4 + (index % 8),
          weight: 200 + index * 40,
          unit: "cm",
        },
        manufacturer: {
          name: GUEST[index % GUEST.length],
          country: "Nepal",
          contact: "workshop@giftheritagenepal.com",
          address: "Thamel, Kathmandu 44600, Nepal",
        },
        occasion: occasionIds[index % occasionIds.length],
        collections: collectionIds[product.category] ? [collectionIds[product.category]] : [],
        featuredBestSeller: bestsellerSlugs.has(product.slug),
      },
    });
    productsCreated += 1;
  }
  report.products = productsCreated;

  // ---- announcements ----------------------------------------------------
  const existingAnnouncements = await payload.find({ collection: "announcements", limit: 1 });
  if (existingAnnouncements.totalDocs === 0) {
    for (const [i, message] of announcements.entries()) {
      await payload.create({
        collection: "announcements",
        data: { message, active: true, order: i },
      });
    }
  }
  report.announcements = announcements.length;

  // ---- discounts --------------------------------------------------------
  const DISCOUNTS = [
    { code: "WELCOME10", type: "percentage", value: 10, minOrder: 0, description: "10% off a first order" },
    { code: "FESTIVE500", type: "fixed", value: 500, minOrder: 3000, description: "Rs 500 off orders over Rs 3,000" },
  ];
  for (const discount of DISCOUNTS) {
    const found = await payload.find({
      collection: "discounts",
      where: { code: { equals: discount.code } },
      limit: 1,
    });
    if (found.docs[0]) continue;
    await payload.create({
      collection: "discounts",
      data: { ...discount, active: true, usageCount: 0 } as never,
    });
  }

  // ---- globals ----------------------------------------------------------
  await payload.updateGlobal({
    slug: "store-settings",
    data: {
      announcementEnabled: true,
      announcementBehaviour: "slide",
      announcementSpeed: 5,
      freeShippingThreshold: 5000,
      shippingFee: 150,
      supportEmail: "hello@giftheritagenepal.com",
    },
  });

  return NextResponse.json({ ok: true, report });
}
