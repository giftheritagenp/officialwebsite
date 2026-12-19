#!/usr/bin/env node
/**
 * End-to-end commerce check against a running server:
 *   product page → add to bag → checkout → discount applied → order placed.
 * Also checks the checkout response's saved-order totals and verifies that
 * the public CMS API cannot read customer orders or create unvalidated ones.
 *
 * Usage: node scripts/qa-commerce.mjs [baseUrl]
 */
import assert from "node:assert/strict";
import path from "node:path";
import { readFile } from "node:fs/promises";

import { createClient } from "@libsql/client";
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const base = (process.argv[2] ?? "http://localhost:3100").replace(/\/$/, "");
const fixtureDb = process.env.QA_CHECKOUT_DB;
if (process.env.QA_CHECKOUT_FIXTURES === "1" && !fixtureDb) {
  throw new Error("Set QA_CHECKOUT_DB to the disposable fixture database under .arena/");
}
if (fixtureDb) {
  assert.ok(fixtureDb.startsWith("file:") &&
    path.resolve(fixtureDb.slice(5)).startsWith(path.join(process.cwd(), ".arena") + path.sep),
  "QA_CHECKOUT_DB must refer to a disposable .arena/ SQLite file");
}
const db = fixtureDb ? createClient({ url: fixtureDb }) : null;
const checks = [];
const ok = (label, pass, detail = "") => {
  checks.push(pass);
  console.log(`${pass ? "\x1b[32mPASS\x1b[0m" : "\x1b[31mFAIL\x1b[0m"}  ${label.padEnd(48)} ${detail}`);
};

const browser = await puppeteer.launch({
  args: chromium.args,
  executablePath: await chromium.executablePath(),
  headless: true,
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1000 });

const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

// 1. product page → bag
await page.goto(`${base}/shop/himalayan-cedar-candle`, { waitUntil: "networkidle2" });
const addButton = await page.$("xpath/.//button[contains(., 'Add to bag')]");
ok("product page has an add-to-bag control", Boolean(addButton));
await addButton.click();
await new Promise((r) => setTimeout(r, 600));

const bagCount = await page.evaluate(() =>
  document.querySelector('a[href="/bag"]')?.textContent?.replace(/\s+/g, " ").trim(),
);
ok("bag counter updates", Boolean(bagCount && /\(1\)/.test(bagCount)), bagCount ?? "");

// 2. checkout
await page.goto(`${base}/checkout`, { waitUntil: "networkidle2" });
const summaryText = await page.evaluate(() => document.body.innerText);
ok("checkout lists the bag line", summaryText.includes("Himalayan Cedar Candle"));
ok("checkout shows a total", /Total/.test(summaryText));

await page.type('input[name="name"]', "Sita Gurung");
await page.type('input[name="email"]', "sita@example.com");
await page.type('input[name="phone"]', "9812345678");
await page.type('input[name="city"]', "Kathmandu");
await page.type('input[name="preferredDeliveryLocation"]', "Home in Baluwatar");
await page.type('textarea[name="address"]', "Baluwatar, Ward 4, House 12");
await page.type('input[name="nearbyLandmark"]', "Next to the park");
await page.type('textarea[name="deliveryInstructions"]', "Call before arrival");
ok("guest checkout collects delivery location and landmark",
  await page.$('input[name="preferredDeliveryLocation"][required]') !== null &&
  await page.$('input[name="nearbyLandmark"]') !== null &&
  await page.$('input[name="phone"][required]') !== null);
ok("checkout has no legacy CRM marketing controls", await page.$('input[name="marketingConsent"]') === null);

// price breakdown + payment choice
const breakdown = await page.evaluate(() => document.body.innerText);
ok("summary lists product price", /Product price/.test(breakdown));
ok("summary lists delivery charge", /Delivery charge/.test(breakdown));
ok("summary lists total amount", /Total amount/.test(breakdown));

const paymentInfo = await fetch(`${base}/api/payment-info`).then((res) => res.json());
const bankReady = paymentInfo.ok && paymentInfo.available === true;
let selectedMethod = "cod";
if (bankReady) {
  ok("configured bank QR enables transfer", await page.$eval('input[value="online"]', (input) => !input.disabled));
  await page.click('input[value="online"]');
  selectedMethod = "online";
  await page.waitForFunction(() => document.querySelector('img[alt^="Bank QR"]')?.complete,
    { timeout: 15000 });
  ok("uploaded bank QR loads from a public Media URL",
    await page.$eval('img[alt^="Bank QR"]', (img) => img.naturalWidth > 0 &&
      new URL(img.currentSrc).pathname.startsWith("/api/media/file/")));
  const proof = await page.$('input[name="proof"]');
  ok("online payment asks for a receipt", Boolean(proof));
  await proof.uploadFile("public/images/payment-qr.png");
  await new Promise((r) => setTimeout(r, 400));
  ok("receipt attachment is shown", await page.evaluate(() => document.body.innerText.includes("payment-qr")));
} else {
  ok("sample or missing QR disables bank transfer", await page.$eval('input[value="online"]', (input) => input.disabled));
  ok("COD needs no receipt upload", await page.$('input[name="proof"]') === null);
  ok("COD selected without an account", await page.$eval('input[value="cod"]', (input) => input.checked));
}

await page.type('input[name="code"]', "WELCOME10");
await page.click("xpath/.//button[contains(., 'Apply')]");
await new Promise((r) => setTimeout(r, 900));
const applied = await page.evaluate(() => document.body.innerText.includes("applied — you saved"));
ok("discount code applies at checkout", applied);

const beforeTotal = await page.evaluate(() => {
  const dd = [...document.querySelectorAll("dd")].pop();
  return dd?.textContent ?? "";
});

const checkoutRequest = page.waitForResponse(
  (response) => response.url().endsWith("/api/checkout") && response.request().method() === "POST",
  { timeout: 30000 },
);
await page.click('button[type="submit"]');
const checkoutResponse = await checkoutRequest;
const placed = await checkoutResponse.json();
await page.waitForFunction(() => /order placed/i.test(document.body.innerText), { timeout: 30000 });
const confirmation = await page.evaluate(() => document.querySelector("main")?.innerText ?? "");
const orderNumber = confirmation.match(/GHN-[A-Z0-9]+/)?.[0] ?? "";
ok("order confirmation rendered from a saved checkout", Boolean(orderNumber) &&
  checkoutResponse.status() === 200 && placed.ok && placed.orderNumber === orderNumber,
  orderNumber);

// 3. private customer records must stay in staff-only CMS endpoints. Checkout
// returns the numbers only after the validated order is successfully saved.
ok("discount deducted from total", placed.discount > 0 &&
  placed.total === placed.subtotal - placed.discount + placed.shipping,
  `${placed.subtotal} − ${placed.discount} + ${placed.shipping} = ${placed.total}`);
ok("checkout total matches summary",
  beforeTotal.includes(placed.total.toLocaleString("en-IN")), `${beforeTotal} vs Rs ${placed.total}`);
ok("selected payment method stored on guest order", placed.paymentMethod === selectedMethod, placed.paymentMethod);
if (db) {
  const saved = (await db.execute({
    sql: `SELECT phone, city, preferred_delivery_location, address, nearby_landmark,
      delivery_instructions, payment_proof_id, payment_method, status, payment_verified,
      subtotal, shipping, total FROM orders WHERE order_number=?`,
    args: [placed.orderNumber],
  })).rows[0];
  ok("guest contact and delivery fields persisted privately", saved?.phone === "9812345678" &&
    saved?.city === "Kathmandu" && saved?.preferred_delivery_location === "Home in Baluwatar" &&
    saved?.address === "Baluwatar, Ward 4, House 12" && saved?.nearby_landmark === "Next to the park" &&
    saved?.delivery_instructions === "Call before arrival");
  const customer = (await db.execute({
    sql: "SELECT full_name, email, phone FROM customers WHERE email=?",
    args: ["sita@example.com"],
  })).rows[0];
  ok("placing an order automatically creates a customer-directory entry",
    customer?.full_name === "Sita Gurung" && customer?.email === "sita@example.com" &&
    customer?.phone === "9812345678");
  ok("order placed is not verified or marketing-opted-in", saved?.status === "pending" &&
    saved?.payment_verified === 0 &&
    saved?.payment_method === selectedMethod &&
    (selectedMethod === "online" ? Number(saved?.payment_proof_id) > 0 : saved?.payment_proof_id == null));
  if (selectedMethod === "online" && saved?.payment_proof_id) {
    const receipt = (await db.execute({
      sql: "SELECT filename FROM payment_proofs WHERE id=?", args: [saved.payment_proof_id],
    })).rows[0];
    ok("receipt bytes recorded outside public Media", Boolean(receipt?.filename) &&
      !receipt.filename.includes("/"));
    const response = await fetch(`${base}/api/payment-proofs/file/${encodeURIComponent(receipt.filename)}`);
    ok("anonymous visitors cannot read the receipt", response.status === 403, `HTTP ${response.status}`);
  }
}
const publicOrders = await fetch(`${base}/api/orders?limit=1`);
ok("anonymous visitors cannot read customer orders", publicOrders.status === 403,
  `HTTP ${publicOrders.status}`);
const publicCreate = await fetch(`${base}/api/orders`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: "{}",
});
ok("anonymous visitors cannot bypass checkout to create orders", publicCreate.status === 403,
  `HTTP ${publicCreate.status}`);

// 4. delivery charge rules and cash on delivery, straight against the API
const api = (body) =>
  fetch(`${base}/api/checkout`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }).then((r) => r.json());

const customer = { name: "QA Buyer", email: "qa@example.com", phone: "9812345678",
  city: "Kathmandu", preferredDeliveryLocation: "QA test home", address: "Ward 4, House 12",
  nearbyLandmark: "Near QA park", deliveryInstructions: "Call first" };
const item = { slug: "himalayan-cedar-candle", qty: 1 };
const missingPhone = await api({ customer: { ...customer, phone: "" }, items: [item], paymentMethod: "cod" });
ok("server rejects guest checkout without a phone", missingPhone.ok === false &&
  /phone/i.test(missingPhone.message), missingPhone.message);
const missingLocation = await api({ customer: { ...customer, preferredDeliveryLocation: "" }, items: [item], paymentMethod: "cod" });
ok("server rejects missing preferred delivery location", missingLocation.ok === false &&
  /delivery location/i.test(missingLocation.message), missingLocation.message);
const invalidMethod = await api({ customer, items: [item], paymentMethod: "invalid" });
ok("server rejects unknown payment methods", invalidMethod.ok === false, invalidMethod.message);

const under = await api({ customer, items: [{ ...item, qty: 2 }], paymentMethod: "cod" });
ok("delivery charged under Rs 5,000", under.ok && under.shipping === 150, `subtotal ${under.subtotal} → ${under.shipping}`);
ok("COD message quotes the total", under.message === `Keep Rs ${under.total.toLocaleString("en-IN")} ready at your delivery location.`, under.message);

const over = await api({ customer, items: [{ ...item, qty: 3 }], paymentMethod: "cod" });
ok("delivery waived over Rs 5,000", over.ok && over.shipping === 0 && over.total === over.subtotal, `subtotal ${over.subtotal} → ${over.shipping}`);

const noProof = await api({ customer, items: [item], paymentMethod: "online" });
ok("online payment blocked without a receipt", noProof.ok === false && /receipt/i.test(noProof.message), noProof.message);
if (!bankReady) {
  const attempt = new FormData();
  attempt.set("payload", JSON.stringify({ customer, items: [item], paymentMethod: "online" }));
  attempt.set("proof", new Blob([await readFile("public/images/payment-qr.png")], { type: "image/png" }), "qa-receipt.png");
  const response = await fetch(`${base}/api/checkout`, { method: "POST", body: attempt });
  const rejected = await response.json();
  ok("server blocks receipt upload with sample bank details", response.status === 503 &&
    rejected.ok === false && /not available/i.test(rejected.message), rejected.message);
}
if (process.env.QA_CHECKOUT_FIXTURES === "1") {
  for (const [price, shipping, total] of [[1000, 150, 1150], [5000, 150, 5150], [5001, 0, 5001]]) {
    const result = await api({ customer, items: [{ slug: `qa-checkout-${price}`, qty: 1,
      price: 1 }], paymentMethod: "cod" }); // tampered client price is ignored
    ok(`API reprices Rs ${price} fixture and delivery`, result.ok && result.subtotal === price &&
      result.shipping === shipping && result.total === total,
      `${result.subtotal} + ${result.shipping} = ${result.total}`);
    const saved = (await db.execute({
      sql: "SELECT subtotal, shipping, total, payment_method, status, payment_verified FROM orders WHERE order_number=?",
      args: [result.orderNumber ?? ""],
    })).rows[0];
    ok(`Rs ${price} guest COD order is saved and unpaid`, saved?.subtotal === price &&
      saved?.shipping === shipping && saved?.total === total && saved?.payment_method === "cod" &&
      saved?.status === "pending" && saved?.payment_verified === 0);
  }
}

ok("no console errors during the flow", errors.length === 0, errors.slice(0, 2).join(" | "));

await browser.close();
db?.close();
const failed = checks.filter((c) => !c).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
