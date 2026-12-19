#!/usr/bin/env node
/**
 * Seed three boundary-price products into an EXISTING DISPOSABLE SQLite copy.
 * Optional --bank configures a QA-only, visibly fake QR/account so the browser
 * test can exercise the receipt path without ever soliciting real transfers.
 *
 * Usage:
 *   mkdir -p .arena/checkout-qa
 *   cp payload.db .arena/checkout-qa/payload.db
 *   DATABASE_URI=file:./.arena/checkout-qa/payload.db node scripts/qa-checkout-fixtures.mjs [--bank]
 *   DATABASE_URI=file:./.arena/checkout-qa/payload.db npm run dev -- --hostname 0.0.0.0
 *   QA_CHECKOUT_FIXTURES=1 QA_CHECKOUT_DB=file:./.arena/checkout-qa/payload.db npm run qa:commerce -- http://localhost:3000
 *
 * Cannot write the default payload.db or run in production. Never run a checkout
 * QA against live data: these fixture orders are intentionally unfulfilled.
 */
import assert from "node:assert/strict";
import { access, mkdir } from "node:fs/promises";
import path from "node:path";

import { createClient } from "@libsql/client";
import QRCode from "qrcode";

const uri = process.env.DATABASE_URI;
assert.ok(uri?.startsWith("file:"), "Set DATABASE_URI to a disposable SQLite copy under .arena/");
const dbPath = path.resolve(uri.slice(5));
assert.ok(dbPath.startsWith(path.join(process.cwd(), ".arena") + path.sep),
  "Fixture DB must be under the ignored .arena/ directory");
assert.notEqual(process.env.NODE_ENV, "production", "Fixtures cannot run in production");
await access(dbPath);
const db = createClient({ url: uri });
try {
  const tables = (await db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='products'")).rows;
  assert.equal(tables.length, 1, "Clone a seeded Payload database first");
  const now = new Date().toISOString();
  for (const price of [1000, 5000, 5001]) {
    const slug = `qa-checkout-${price}`;
    const sku = `QA-CHECKOUT-${price}`;
    await db.execute({
      sql: `INSERT INTO products (title, sku, meta_slug, pricing_price, updated_at, created_at)
        SELECT ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM products WHERE meta_slug=?)`,
      args: [`Checkout QA Fixture ${price} (not for sale)`, sku, slug, price, now, now, slug],
    });
    const saved = await db.execute({ sql: "SELECT pricing_price FROM products WHERE meta_slug=?", args: [slug] });
    assert.equal(saved.rows[0]?.pricing_price, price, `Fixture ${slug} has the wrong price`);
  }
  if (process.argv.includes("--bank")) {
    const filename = "qa-checkout-not-for-payment.png";
    await mkdir("public/media", { recursive: true });
    await QRCode.toFile(path.join("public/media", filename), "QA TEST ONLY. DO NOT SEND MONEY.", {
      width: 512, margin: 2,
    });
    const url = `/api/media/file/${filename}`;
    await db.execute({
      sql: `INSERT INTO media (alt, url, filename, mime_type, updated_at, created_at)
        SELECT ?, ?, ?, 'image/png', ?, ? WHERE NOT EXISTS (SELECT 1 FROM media WHERE filename=?)`,
      args: ["QA TEST ONLY. DO NOT PAY.", url, filename, now, now, filename],
    });
    const qr = await db.execute({ sql: "SELECT id FROM media WHERE filename=?", args: [filename] });
    assert.ok(qr.rows[0]?.id);
    await db.execute({
      sql: `UPDATE store_settings SET payment_qr_id=?, bank_name=?, account_name=?, account_number=?, payment_note=?, updated_at=? WHERE id=1`,
      args: [qr.rows[0].id, "Checkout QA — NOT A BANK", "QA ONLY — DO NOT PAY",
        "QA-NOT-REAL-5678", "QA TEST ONLY — do not send money. Upload a sample image to test receipt handling.", now],
    });
  }
  console.log(`QA boundary-price fixtures ready in ${dbPath}; bank transfer ${process.argv.includes("--bank") ? "QA-only enabled" : "left unchanged"}.`);
} finally { db.close(); }
