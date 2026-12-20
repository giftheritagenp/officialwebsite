import { NextResponse } from "next/server";

import config from "@payload-config";
import { getPayload } from "payload";

import { validSeedToken } from "@/lib/admin/seed-auth";
import { brand } from "@/data/home";

/**
 * Maintenance endpoint for a fresh install. The demo catalogue that earlier
 * versions seeded from this route has been removed from the project; the route
 * now only bootstraps the first admin account, and can purge the demo records
 * an older install may still hold.
 *
 *   POST /api/seed                    — create the first admin (if none exists)
 *   POST /api/seed {"action":"purge-demo"} — delete the retired demo records
 *
 * Both actions require the private `x-seed-token` header (`SEED_TOKEN`).
 */

/** The demo catalogue slugs an older install may still hold. Deleting is
 * strictly limited to these exact identifiers — never staff-created records. */
const DEMO_PRODUCT_SLUGS = [
  "himalayan-cedar-candle",
  "rose-oud-candle",
  "everest-candle-trio",
  "premium-serving-bowl",
  "aesthetic-gift-bowls",
  "premium-candle-jar",
  "neem-turmeric-soap",
  "himalayan-rose-soap",
  "soap-gift-trio",
  "copper-table-lamp",
  "heritage-heavyweight-tee",
  "heritage-tee-washed-black",
  "heritage-longsleeve-ink",
  "retro-graphic-tee-mud",
  "court-tee-rust",
  "heritage-tee-3-pack",
  // Older demo records superseded by the bowls-and-candle-jars refresh.
  "terracotta-serving-bowl",
  "brass-rim-plates",
  "stoneware-gift-bowls",
];

const DEMO_COLLECTION_SLUGS = ["candles", "tableware", "soaps", "lighting", "apparel"];

const DEMO_OCCASION_SLUGS = [
  "dashain", "tihar", "weddings", "housewarming", "birthdays", "corporate",
];

const DEMO_BLOG_SLUGS = ["gifting-handmade", "candle-care", "heavyweight-tee-three-ways"];

const DEMO_DISCOUNT_CODES = ["WELCOME10", "FESTIVE500"];

/** Every image filename the demo catalogue ever imported into Media. */
const DEMO_MEDIA_FILES = [
  "aesthetic-gift-bowls.jpg",
  "cat-multipacks.jpg",
  "cedar-glass-candle.jpg",
  "glass-candle-trio.jpg",
  "hero-leaves-pexels-1084510.jpg",
  "lamp-copper.jpg",
  "model-a.jpg",
  "model-b.jpg",
  "premium-candle-jar.jpg",
  "premium-serving-bowl.jpg",
  "product-black.jpg",
  "product-chalk.jpg",
  "product-ink.jpg",
  "product-mud.jpg",
  "product-rust.jpg",
  "rose-glass-candle.jpg",
  "soap-box.jpg",
  "soap-neem.jpg",
  "soap-rose.jpg",
  // Pre-refresh concept photos.
  "bowl-terracotta.jpg",
  "bowl-stoneware.jpg",
  "candle-cedar.jpg",
  "candle-rose.jpg",
  "candle-trio.jpg",
  "plates-brass.jpg",
];

/** QA scripts and manual tests place orders with throwaway identities. */
const TEST_EMAIL_PATTERN = /@(?:example\.(?:com|org|net|invalid)|test\.(?:com|invalid))$/i;

async function deleteBySlug(
  payload: Awaited<ReturnType<typeof getPayload>>,
  collection: "products" | "product-collections" | "occasions" | "blog-posts",
  slugs: string[],
): Promise<number> {
  let deleted = 0;
  for (const slug of slugs) {
    const found = await payload.find({
      collection, where: { slug: { equals: slug } }, limit: 100, overrideAccess: true,
    });
    for (const doc of found.docs) {
      await payload.delete({ collection, id: doc.id, overrideAccess: true });
      deleted += 1;
    }
  }
  return deleted;
}

async function purgeDemo(payload: Awaited<ReturnType<typeof getPayload>>) {
  const report: Record<string, number> = {};

  report.products = await deleteBySlug(payload, "products", DEMO_PRODUCT_SLUGS);
  report.collections = await deleteBySlug(payload, "product-collections", DEMO_COLLECTION_SLUGS);
  report.occasions = await deleteBySlug(payload, "occasions", DEMO_OCCASION_SLUGS);
  report.blogPosts = await deleteBySlug(payload, "blog-posts", DEMO_BLOG_SLUGS);

  report.discounts = 0;
  for (const code of DEMO_DISCOUNT_CODES) {
    const found = await payload.find({
      collection: "discounts", where: { code: { equals: code } }, limit: 100, overrideAccess: true,
    });
    for (const doc of found.docs) {
      await payload.delete({ collection: "discounts", id: doc.id, overrideAccess: true });
      report.discounts += 1;
    }
  }

  // Test orders and the throwaway customer records they created.
  report.orders = 0;
  report.paymentProofs = 0;
  report.customers = 0;
  const testCustomerIds = new Set<string>();
  for (let page = 1; ; page += 1) {
    const batch = await payload.find({
      collection: "customers", page, limit: 100, depth: 0, overrideAccess: true,
    });
    for (const doc of batch.docs) {
      const email = (doc.email ?? "").toLowerCase();
      const name = doc.fullName ?? "";
      if (TEST_EMAIL_PATTERN.test(email) || /^qa\b/i.test(name)) {
        testCustomerIds.add(String(doc.id));
      }
    }
    if (!batch.hasNextPage) break;
  }
  const proofIds = new Set<string>();
  for (let page = 1; ; page += 1) {
    const batch = await payload.find({
      collection: "orders", page, limit: 100, depth: 0, overrideAccess: true,
    });
    for (const doc of batch.docs) {
      const email = String((doc as { customer?: { email?: string } }).customer?.email ??
        (doc as { customerEmail?: string }).customerEmail ?? "").toLowerCase();
      const linkedCustomer = (doc as { customer?: number | string | { id: number | string } }).customer;
      const linkedId = linkedCustomer == null ? null : String(typeof linkedCustomer === "object" ? linkedCustomer.id : linkedCustomer);
      const isTest = TEST_EMAIL_PATTERN.test(email) || (linkedId != null && testCustomerIds.has(linkedId));
      if (!isTest) continue;
      const proof = (doc as { paymentProof?: number | string | { id: number | string } | null }).paymentProof;
      if (proof != null) {
        proofIds.add(String(typeof proof === "object" ? proof.id : proof));
      }
      await payload.delete({ collection: "orders", id: doc.id, overrideAccess: true });
      report.orders += 1;
    }
    if (!batch.hasNextPage) break;
  }
  for (const id of proofIds) {
    await payload.delete({ collection: "payment-proofs", id, overrideAccess: true }).catch(() => undefined);
    report.paymentProofs += 1;
  }
  for (const id of testCustomerIds) {
    await payload.delete({ collection: "customers", id, overrideAccess: true }).catch(() => undefined);
    report.customers += 1;
  }

  // Demo media last: products and posts released their references above.
  report.media = 0;
  for (const filename of DEMO_MEDIA_FILES) {
    const found = await payload.find({
      collection: "media", where: { filename: { equals: filename } }, limit: 100, overrideAccess: true,
    });
    for (const doc of found.docs) {
      await payload.delete({ collection: "media", id: doc.id, overrideAccess: true });
      report.media += 1;
    }
  }

  return report;
}

export async function POST(request: Request) {
  if (!validSeedToken(request.headers.get("x-seed-token"), process.env.SEED_TOKEN)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payload = await getPayload({ config });
  const body = (await request.json().catch(() => null)) as { action?: string } | null;
  const action = body?.action ?? "bootstrap";

  if (action === "purge-demo") {
    const report = await purgeDemo(payload);
    return NextResponse.json({ ok: true, action, report });
  }

  if (action !== "bootstrap") {
    return NextResponse.json({ error: `Unknown action "${action}".` }, { status: 400 });
  }

  // ---- admin user -------------------------------------------------------
  const report: Record<string, number> = {};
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

  return NextResponse.json({ ok: true, action, report });
}
