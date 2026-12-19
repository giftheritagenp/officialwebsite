import { createHash } from "crypto";
import fs from "fs/promises";
import path from "path";

import config from "@payload-config";
import { getPayload } from "payload";
import { NextResponse } from "next/server";

import { validSeedToken } from "@/lib/admin/seed-auth";

import { allProducts, articles, getProductDetail, legacyProducts, parsePrice, type Article } from "@/data/site";
import { announcements, bestsellers, brand, categories } from "@/data/home";
import { RETIRED_SIGNUP_INVITE } from "@/lib/retired-announcements";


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

function articleBody(article: Article) {
  const node = (type: "heading" | "paragraph", text: string) => ({
    type,
    ...(type === "heading" && { tag: "h2" as const }),
    format: "" as const, indent: 0, version: 1, direction: null as null,
    children: [{ type: "text", version: 1, detail: 0, format: 0, mode: "normal", style: "", text }],
  });
  return {
    root: {
      ...paragraph("").root,
      children: article.body.flatMap(({ heading, paragraphs }) => [
        ...(heading ? [node("heading", heading)] : []),
        ...paragraphs.map((text) => node("paragraph", text)),
      ]),
    },
  };
}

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
  "Gift Heritage Nepal",
];

const CONCEPT_MEDIA_ALTS: Record<string, string> = {
  "cedar-glass-candle.jpg": "Illustrative concept of a cedar candle in a jar",
  "rose-glass-candle.jpg": "Illustrative concept of a rose candle in a jar",
  "glass-candle-trio.jpg": "Illustrative concept of a candle gift set",
  "premium-serving-bowl.jpg": "Illustrative concept of a premium bowl",
  "aesthetic-gift-bowls.jpg": "Illustrative concept of a pair of gift bowls",
  "premium-candle-jar.jpg": "Illustrative concept of a premium candle jar",
};

// SHA-256 of the ORIGINAL demo copy, not the updated catalogue copy. Recognize
// only untouched demo stories so seeding cannot overwrite CMS-edited prose.
// Keep retired material claims out of the source and out of new records.
const DEMO_STORY_HASHES: Record<string, string> = {
  "himalayan-cedar-candle": "db614994f880431bbf05c7b2e54c0758b46b7d59246ca9e108d43267bf105b3c",
  "rose-oud-candle": "bd676c8fa56021761e93931c5cec9b427eee242285c5cca0a32b0dda562b529b",
  "everest-candle-trio": "f53bacae69763cf44fe1e47e877e913bcdb62b1712e56414862021336a0da2d8",
  "terracotta-serving-bowl": "66c24d71d992d8ac68fc4a8c8a8b0672ca0fbc45184e32c34918982a39923a44",
  "brass-rim-plates": "5fc05eeb7476e5e214ab909b43307c00294ef2d2bbd53a2d8caa21148df666a5",
  "stoneware-gift-bowls": "8b89ebca612139d3bdf239efbfed8fb49aed40117a8f3233f5c3dd80f426553f",
};
// Earlier concept-seeded preview data also needs its unverified demo copy
// refreshed; these digests match only that transitional text, never edits.
const INTERIM_STORY_HASHES: Record<string, string> = {
  "himalayan-cedar-candle": "6305e354091f9aa29e63aaf9548e77073e12a237210660048a3c2fb3762e6b84",
  "rose-oud-candle": "dfd677c9aef619a92f6bd06ddc309fb7595bad2c95d40f4aa084871b9bf9d342",
  "everest-candle-trio": "11ec3417f147cd8270012dd5e90b422f9dce06002f3e3b17b82a0f5fd6a27227",
  "premium-candle-jar": "6058bc4beb3049eeb6b7561575549637e8432b89509132eb68b6af0e41834f59",
};
const INTERIM_CANDLE_CATEGORY_HASH = "7f6a4f23d9fd10a61b83ecf7ec8728d92b320ffc6fd8c29442f452ae38ee705f";

const DEMO_CATEGORY_HASHES: Record<string, string> = {
  candles: "408dec7978b13a709c4bd69ab4df726c9906d42127150d46dab14384a7db9d0e",
  tableware: "31bf57e645bfcaf14b81d0323e3ca9aed6ea0cca494ab999bdda47edc363a481",
};
const DEMO_CATEGORY_IMAGES: Record<string, string> = {
  candles: "candle-trio.jpg",
  tableware: "plates-brass.jpg",
};
const DEMO_PRODUCT_IMAGES: Record<string, string> = {
  "himalayan-cedar-candle": "candle-cedar.jpg",
  "rose-oud-candle": "candle-rose.jpg",
  "everest-candle-trio": "candle-trio.jpg",
  "terracotta-serving-bowl": "bowl-terracotta.jpg",
  "brass-rim-plates": "plates-brass.jpg",
  "stoneware-gift-bowls": "bowl-stoneware.jpg",
};

function sha256(text: string | null | undefined) {
  return text == null ? "" : createHash("sha256").update(text).digest("hex");
}

/** Read only the exact single-paragraph shape created by this seed route. */
function seededStoryText(story: { description?: unknown } | null | undefined): string | null {
  const document = story?.description as {
    root?: { children?: { type?: string; children?: { type?: string; text?: string }[] }[] };
  } | null | undefined;
  const nodes = document?.root?.children;
  if (nodes?.length !== 1 || nodes[0].type !== "paragraph") return null;
  const contents = nodes[0].children;
  return contents?.length === 1 && contents[0].type === "text" ? contents[0].text ?? null : null;
}

/**
 * Seeds the CMS from the storefront's own catalogue. Idempotent: running it a
 * second time tops up anything missing without duplicating records.
 */
export async function POST(request: Request) {
  if (!validSeedToken(request.headers.get("x-seed-token"), process.env.SEED_TOKEN)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payload = await getPayload({ config });
  const report: Record<string, number> = {};

  // ---- admin user -------------------------------------------------------
  const users = await payload.find({ collection: "users", limit: 1 });
  if (users.totalDocs === 0) {
    const adminPassword = process.env.SEED_ADMIN_PASSWORD;
    if (!adminPassword || adminPassword.length < 20) {
      return NextResponse.json({ error: "Set a unique SEED_ADMIN_PASSWORD (20+ characters) before first seeding." }, { status: 503 });
    }
    await payload.create({
      collection: "users",
      data: {
        email: process.env.SEED_ADMIN_EMAIL ?? brand.email,
        password: adminPassword,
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
    const file = doc.filename ?? "";
    mediaByFile[file] = doc.id;
    // Existing demo imports used filename-derived alt text. Preserve any alt
    // that has been edited, but label recognized concept images in the CMS.
    if (CONCEPT_MEDIA_ALTS[file] && doc.alt === file.replace(/\.jpg$/, "").replace(/-/g, " ")) {
      await payload.update({ collection: "media", id: doc.id, data: { alt: CONCEPT_MEDIA_ALTS[file] } });
    }
  }
  let mediaCreated = 0;
  for (const file of files) {
    if (mediaByFile[file]) continue;
    const data = await fs.readFile(path.join(imagesDir, file));
    const created = await payload.create({
      collection: "media",
      data: { alt: CONCEPT_MEDIA_ALTS[file] ?? file.replace(/\.jpg$/, "").replace(/-/g, " ") },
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
      // Refresh only the two original demo categories with their old photos.
      // A staff-edited description is retained, even when the image is replaced.
      const existing = found.docs[0];
      const image = existing.image;
      const filename = image && typeof image === "object" ? image.filename : undefined;
      const originalTitle = category.slug === "tableware" ? "Tableware" : category.title;
      if (DEMO_CATEGORY_IMAGES[category.slug] === filename && existing.title === originalTitle) {
        await payload.update({
          collection: "product-collections",
          id: existing.id,
          data: {
            title: category.title,
            description: sha256(existing.description) === DEMO_CATEGORY_HASHES[category.slug]
              ? category.desc
              : existing.description,
            image: mediaByFile[path.basename(category.img)] ?? undefined,
          },
        });
      } else if (category.slug === "candles" && existing.title === category.title &&
        filename === path.basename(category.img) &&
        sha256(existing.description) === INTERIM_CANDLE_CATEGORY_HASH) {
        await payload.update({
          collection: "product-collections",
          id: existing.id,
          data: { description: category.desc },
        });
      }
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
  let productsUpdated = 0;
  for (const [index, product] of allProducts.entries()) {
    const detail = getProductDetail(product);
    const gallery = detail.gallery
      .map((src) => mediaByFile[path.basename(src)])
      .filter(Boolean)
      .map((image) => ({ image }));
    const found = await payload.find({
      collection: "products",
      where: { "meta.slug": { equals: product.slug } },
      limit: 1,
    });
    const legacySlug = Object.keys(legacyProducts).find(
      (slug) => legacyProducts[slug].slug === product.slug,
    );
    const legacyDoc = !found.docs[0] && legacySlug
      ? (await payload.find({
          collection: "products",
          where: { "meta.slug": { equals: legacySlug } },
          limit: 1,
        })).docs[0]
      : undefined;
    const existing = found.docs[0] ?? legacyDoc;
    if (existing) {
      const firstImage = existing.story?.gallery?.[0]?.image;
      const firstFilename = firstImage && typeof firstImage === "object"
        ? firstImage.filename
        : undefined;
      const originalSlug = existing.meta?.slug ?? "";
      const oldStory = seededStoryText(existing.story);
      const isDemoStory = sha256(oldStory) === DEMO_STORY_HASHES[originalSlug];
      const isDefaultLegacy = legacySlug && originalSlug === legacySlug &&
        existing.title === legacyProducts[legacySlug].title &&
        firstFilename === DEMO_PRODUCT_IMAGES[legacySlug] && isDemoStory;
      const isDefaultCandle = product.category === "Candles" &&
        originalSlug === product.slug && existing.title === product.name &&
        firstFilename === DEMO_PRODUCT_IMAGES[originalSlug] && isDemoStory;
      const isInterimDemo = product.conceptImage && originalSlug === product.slug &&
        existing.title === product.name && firstFilename === path.basename(product.img) &&
        sha256(oldStory) === INTERIM_STORY_HASHES[originalSlug];
      const demoMaker = existing.manufacturer?.name === GUEST[index % GUEST.length] &&
        existing.manufacturer?.contact === "workshop@giftheritagenepal.com";
      const oldMaterialMaker = existing.manufacturer?.name === "Kathmandu Clay Studio";
      const demoDimensions = existing.dimensions?.length === 12 + (index % 6) &&
        existing.dimensions?.weight === 200 + index * 40;
      // Only refresh recognized demo stories/photos. Prices, stock, SKUs,
      // edited metadata and independently edited maker details survive.
      if (isDefaultLegacy || isDefaultCandle || isInterimDemo) {
        await payload.update({
          collection: "products",
          id: existing.id,
          data: {
            title: product.name,
            meta: {
              ...existing.meta,
              ...(existing.meta?.metaTitle === `${existing.title} — ${brand.name}` && {
                metaTitle: `${product.name} — ${brand.name}`,
              }),
              ...(existing.meta?.metaDescription === oldStory?.slice(0, 155) && {
                metaDescription: detail.description.slice(0, 155),
              }),
              ...(existing.meta?.excerpt === oldStory?.split(". ")[0].slice(0, 120) + "." && {
                excerpt: detail.description.split(". ")[0].slice(0, 120) + ".",
              }),
              slug: product.slug,
            },
            story: { description: paragraph(detail.description), gallery },
            ...(isDefaultLegacy && {
              collections: collectionIds[product.category] ? [collectionIds[product.category]] : [],
            }),
            // The original demo populated these fields with placeholders,
            // which cannot establish the maker or measurements of a concept.
            ...((demoMaker || oldMaterialMaker) && {
              manufacturer: { name: null, country: null, contact: null, address: null },
            }),
            ...(demoDimensions && {
              dimensions: { length: null, width: null, height: null, weight: null },
            }),
          },
        });
        productsUpdated += 1;
      } else if (product.conceptImage && originalSlug === product.slug &&
        existing.title === product.name && firstFilename === path.basename(product.img) &&
        (demoMaker || demoDimensions)) {
        // Clean up placeholder maker/measurements from an earlier run of this
        // seed without changing any editor-authored copy, pricing or images.
        await payload.update({
          collection: "products",
          id: existing.id,
          data: {
            ...(demoMaker && {
              manufacturer: { name: null, country: null, contact: null, address: null },
            }),
            ...(demoDimensions && {
              dimensions: { length: null, width: null, height: null, weight: null },
            }),
          },
        });
        productsUpdated += 1;
      }
      continue;
    }

    const price = parsePrice(product.price);
    const isApparel = product.category === "Apparel";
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
        // Illustrative concepts do not establish dimensions or a manufacturer.
        ...(!product.conceptImage && {
          dimensions: {
            length: 12 + (index % 6),
            width: 10 + (index % 5),
            height: 4 + (index % 8),
            weight: 200 + index * 40,
            unit: "cm" as const,
          },
          manufacturer: {
            name: GUEST[index % GUEST.length],
            country: "Nepal",
            contact: "workshop@giftheritagenepal.com",
            address: brand.address,
          },
        }),
        occasion: occasionIds[index % occasionIds.length],
        collections: collectionIds[product.category] ? [collectionIds[product.category]] : [],
        featuredBestSeller: bestsellerSlugs.has(product.slug),
      },
    });
    productsCreated += 1;
  }
  report.products = productsCreated;
  report.productsUpdated = productsUpdated;

  // ---- journal ----------------------------------------------------------
  // Import checked-in articles once. Never overwrite a post (including its
  // SEO, status, body or image) after an editor has saved it in the dashboard.
  let postsCreated = 0;
  for (const article of articles) {
    const found = await payload.find({
      collection: "blog-posts", where: { slug: { equals: article.slug } }, limit: 1,
    });
    if (found.totalDocs) continue;
    await payload.create({
      collection: "blog-posts",
      data: {
        title: article.title,
        slug: article.slug,
        category: article.category,
        readTime: article.read,
        publishedAt: new Date(article.date).toISOString(),
        status: "published",
        conceptImage: Boolean(article.conceptImage),
        body: articleBody(article),
        meta: {
          metaTitle: `${article.title} — ${brand.name} Journal`,
          metaDescription: article.excerpt.slice(0, 160),
          excerpt: article.excerpt,
          featuredImage: mediaByFile[path.basename(article.img)] ?? undefined,
        },
      },
    });
    postsCreated += 1;
  }
  report.blogPosts = postsCreated;

  // ---- announcements ----------------------------------------------------
  // Clean up the precise legacy seed item without touching staff-edited copy.
  const retiredInvites = await payload.find({
    collection: "announcements",
    where: { message: { equals: RETIRED_SIGNUP_INVITE } },
    limit: 100,
  });
  let retiredCount = 0;
  for (const doc of retiredInvites.docs) {
    if (doc.message !== RETIRED_SIGNUP_INVITE) continue;
    await payload.delete({ collection: "announcements", id: doc.id });
    retiredCount += 1;
  }
  report.retiredInvites = retiredCount;

  const existingAnnouncements = await payload.find({ collection: "announcements", limit: 1 });
  if (existingAnnouncements.totalDocs === 0) {
    for (const [i, message] of announcements.entries()) {
      await payload.create({
        collection: "announcements",
        data: { message, active: true, order: i },
      });
    }
  } else {
    const oldStudioMessage = await payload.find({
      collection: "announcements",
      where: { message: { equals: "Hand-poured in Kathmandu" } },
      limit: 20,
    });
    for (const doc of oldStudioMessage.docs) {
      await payload.update({
        collection: "announcements",
        id: doc.id,
        data: { message: "Candles hand-poured in Bhaktapur" },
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
      supportEmail: brand.email,
    },
  });

  return NextResponse.json({ ok: true, report });
}
