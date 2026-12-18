#!/usr/bin/env node
/**
 * End-to-end commerce check against a running server:
 *   product page → add to bag → checkout → discount applied → order placed.
 * Also checks the checkout response's saved-order totals and verifies that
 * the public CMS API cannot read customer orders or create unvalidated ones.
 *
 * Usage: node scripts/qa-commerce.mjs [baseUrl]
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const base = (process.argv[2] ?? "http://localhost:3100").replace(/\/$/, "");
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
await page.type('textarea[name="address"]', "Baluwatar, Ward 4");

// price breakdown + payment choice
const breakdown = await page.evaluate(() => document.body.innerText);
ok("summary lists product price", /Product price/.test(breakdown));
ok("summary lists delivery charge", /Delivery charge/.test(breakdown));
ok("summary lists total amount", /Total amount/.test(breakdown));

const proof = await page.$('input[name="proof"]');
ok("online payment asks for a receipt", Boolean(proof));
await page.click('input[value="online"]');
await new Promise((r) => setTimeout(r, 400));
await proof.uploadFile("public/images/payment-qr.png");
await new Promise((r) => setTimeout(r, 400));
const attached = await page.evaluate(() => document.body.innerText.includes("payment-qr"));
ok("receipt attachment is shown", attached);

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
ok("online payment selected", placed.paymentMethod === "online");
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

const customer = { name: "QA Buyer", email: "qa@example.com", city: "Kathmandu", address: "Baluwatar" };
const under = await api({ customer, items: [{ slug: "himalayan-cedar-candle", qty: 2 }], paymentMethod: "cod" });
ok("delivery charged under Rs 5,000", under.shipping === 150, `subtotal ${under.subtotal} → ${under.shipping}`);
ok("COD message quotes the total", under.message === `Keep Rs ${under.total.toLocaleString("en-IN")} ready at your pickup location.`, under.message);

const over = await api({ customer, items: [{ slug: "himalayan-cedar-candle", qty: 3 }], paymentMethod: "cod" });
ok("delivery waived over Rs 5,000", over.shipping === 0 && over.total === over.subtotal, `subtotal ${over.subtotal} → ${over.shipping}`);

const noProof = await fetch(`${base}/api/checkout`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ customer, items: [{ slug: "neem-turmeric-soap", qty: 1 }], paymentMethod: "online" }),
}).then((r) => r.json());
ok("online payment blocked without a receipt", noProof.ok === false, noProof.message);

ok("no console errors during the flow", errors.length === 0, errors.slice(0, 2).join(" | "));

await browser.close();
const failed = checks.filter((c) => !c).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
