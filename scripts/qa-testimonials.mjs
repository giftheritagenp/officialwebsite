#!/usr/bin/env node
/** Local-only Testimonials admin → homepage integration check. Creates a
 * throwaway admin, validates the form and sidebar, exercises CRUD/validation,
 * checks rendered cards and aggregates, then restores the original state.
 *
 * Usage: LD_LIBRARY_PATH=/tmp/al2023/lib BASE_URL=http://localhost:3000 npm run qa:testimonials
 */
import { createClient } from "@libsql/client";
import chromium from "@sparticuz/chromium";
import { pbkdf2Sync, randomBytes } from "node:crypto";
import puppeteer from "puppeteer-core";

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
if (!["localhost", "127.0.0.1"].includes(new URL(BASE).hostname)) {
  throw new Error("Testimonial mutation QA must run against a local server, never a shared preview or production.");
}
const db = createClient({ url: process.env.DATABASE_URI ?? "file:./payload.db" });
const suffix = randomBytes(5).toString("hex");
const email = `testimonial-qa-${suffix}@example.test`;
const password = randomBytes(28).toString("hex");
const createdIds = [];
let userId;
let token;
let browser;
let passed = 0;
function check(label, okay, detail = "") {
  console.log(`${okay ? "✓" : "✗"} ${label}${detail ? ` — ${detail}` : ""}`);
  if (!okay) throw new Error(label);
  passed += 1;
}

async function api(method, path, data) {
  const response = await fetch(`${BASE}/api/${path}`, {
    method,
    headers: { Authorization: `JWT ${token}`, ...(data ? { "content-type": "application/json" } : {}) },
    ...(data ? { body: JSON.stringify(data) } : {}),
  });
  const json = await response.json();
  if (!response.ok) throw new Error(`${method} /api/${path}: ${response.status} ${JSON.stringify(json).slice(0, 400)}`);
  return json;
}

async function rejected(data) {
  const response = await fetch(`${BASE}/api/testimonials`, {
    method: "POST", headers: { Authorization: `JWT ${token}`, "content-type": "application/json" },
    body: JSON.stringify(data),
  });
  return response.status;
}

async function homepage(page) {
  await page.goto(`${BASE}/`, { waitUntil: "networkidle2", timeout: 60000 });
  return page.evaluate(() => {
    const section = document.querySelector('section[aria-label="Reviews"]');
    const cards = [...section.querySelectorAll('figure[class*="card"]')];
    return {
      label: section.querySelector('h2')?.textContent?.trim(),
      figures: [...section.querySelectorAll('[class*="figureValue"]')].map((node) => node.textContent.trim()),
      captions: [...section.querySelectorAll('[class*="figureCaption"]')].map((node) => node.textContent.trim()),
      cards: cards.map((card) => {
        const cardRect = card.getBoundingClientRect();
        const captionRect = card.querySelector('figcaption')?.getBoundingClientRect();
        return {
          name: card.querySelector('figcaption [class*="name"]')?.textContent?.trim(),
          bought: card.querySelector('figcaption [class*="bought"]')?.textContent?.trim(),
          quote: card.querySelector('blockquote')?.textContent?.trim(),
          stars: card.querySelector('[class*="stars"]')?.textContent?.trim(),
          rating: card.querySelector('[class*="stars"]')?.getAttribute("aria-label"),
          width: cardRect.width,
          height: cardRect.height,
          images: card.querySelectorAll("img").length,
          quoteOverflows: card.querySelector('blockquote').scrollHeight > card.querySelector('blockquote').clientHeight + 1,
          // The caption (name / bought) must sit inside the card border —
          // the old fixed-height mobile card clipped it below the edge.
          captionInside: Boolean(captionRect) &&
            captionRect.bottom <= cardRect.bottom + 1 && captionRect.top >= cardRect.top - 1,
        };
      }),
    };
  });
}

try {
  const salt = randomBytes(32).toString("hex");
  const hash = `pbkdf2-sha256-100k-v1:${pbkdf2Sync(password, salt, 100000, 32, "sha256").toString("hex")}`;
  const inserted = await db.execute({
    sql: "INSERT INTO users (name, role, email, salt, hash) VALUES (?, 'admin', ?, ?, ?) RETURNING id",
    args: ["Temporary Testimonials QA", email, salt, hash],
  });
  userId = inserted.rows[0].id;
  const login = await fetch(`${BASE}/api/users/login`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  token = (await login.json()).token;
  check("temporary local admin authenticates", login.ok && Boolean(token));

  const recordsBefore = await api("GET", "testimonials?limit=1000&depth=0");
  check("Testimonials REST collection is available", Array.isArray(recordsBefore.docs));
  const publicPost = await fetch(`${BASE}/api/testimonials`, {
    method: "POST", headers: { "content-type": "application/json" }, body: "{}",
  });
  check("anonymous visitors cannot create testimonials", publicPost.status === 403);
  check("required testimonial fields reject an empty record", await rejected({}) === 400);
  check("rating rejects values outside one to five", await rejected({
    customerName: "Invalid", rating: "6", content: "No", boughtProduct: "Unknown",
  }) === 400);
  check("content length is bounded", await rejected({
    customerName: "Too long", rating: "5", content: "x".repeat(181), boughtProduct: "Soap",
  }) === 400);

  browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 900 });
  await page.setCookie({ name: "payload-token", value: token, url: BASE, httpOnly: true, sameSite: "Lax" });
  await page.goto(`${BASE}/admin/collections/testimonials/create`, { waitUntil: "networkidle2", timeout: 90000 });
  const admin = await page.evaluate(() => ({
    nav: [...document.querySelectorAll('.nav__link[href^="/admin/collections/"]')]
      .map((link) => ({ href: link.getAttribute("href"), label: link.textContent.trim() })),
    fields: [...document.querySelectorAll('input[name],textarea[name]')].map((field) => field.name),
    formText: document.body.innerText,
    testimonialsInMoreTools: Boolean(document.querySelector('.ghn-nav-more[open] #nav-testimonials')),
    discountsInPrimaryMenu: Boolean(document.querySelector('.ghn-nav-menu > #nav-discounts')),
  }));
  check("Testimonials is named correctly and remains reachable from More tools",
    admin.nav.some((item) => item.href === "/admin/collections/testimonials" && item.label === "Testimonials") &&
    admin.testimonialsInMoreTools && admin.discountsInPrimaryMenu,
    admin.nav.map((item) => `${item.label}: ${item.href}`).join(", "));
  check("admin form has the four requested fields without a customer image",
    ["customerName", "content", "boughtProduct"].every((name) => admin.fields.includes(name)) &&
    admin.formText.includes("Rating") && !admin.formText.includes("Customer photo") &&
    !admin.fields.some((name) => /image|photo/i.test(name)));
  await page.setViewport({ width: 390, height: 844 });
  await page.reload({ waitUntil: "networkidle2" });
  const adminWidth = await page.evaluate(() => ({
    screen: window.innerWidth, content: document.documentElement.scrollWidth,
  }));
  check("testimonial editor does not overflow a phone viewport",
    adminWidth.content <= adminWidth.screen + 1, JSON.stringify(adminWidth));
  await page.setViewport({ width: 1600, height: 900 });

  const before = await homepage(page);
  const firstData = {
    customerName: `Nima QA ${suffix}`, rating: "3",
    content: `Genuinely pleased with the care taken in packing my gift. ${suffix}`,
    boughtProduct: "Himalayan Cedar Candle",
  };
  // Use the real admin form, not only the REST endpoint, for the first record.
  await page.goto(`${BASE}/admin/collections/testimonials/create`, { waitUntil: "networkidle2" });
  await page.type('input[name="customerName"]', firstData.customerName);
  await page.type('textarea[name="content"]', firstData.content);
  await page.type('input[name="boughtProduct"]', firstData.boughtProduct);
  await page.click('#field-rating [role="combobox"]');
  await page.click('#field-rating [role="option"][id$="-option-2"]');
  await page.click("#action-save");
  await page.waitForFunction(async (name) => {
    const response = await fetch(`/api/testimonials?where[customerName][equals]=${encodeURIComponent(name)}&limit=1`);
    return response.ok && (await response.json()).docs?.length === 1;
  }, { timeout: 20000 }, firstData.customerName);
  const first = (await api("GET", `testimonials?where[customerName][equals]=${encodeURIComponent(firstData.customerName)}&limit=1`)).docs[0];
  createdIds.push(first.id);
  check("admin form saves a testimonial with exactly the entered fields",
    first.customerName === firstData.customerName && first.rating === firstData.rating &&
    first.content === firstData.content && first.boughtProduct === firstData.boughtProduct &&
    !Object.hasOwn(first, "image"));

  const one = await homepage(page);
  check("new testimonial appears in unchanged homepage card markup",
    one.cards[0]?.name === firstData.customerName && one.cards[0].quote === `“${firstData.content}”` &&
    one.cards[0].bought === `Bought: ${firstData.boughtProduct}` &&
    one.cards[0].stars === "★★★☆☆" && one.cards[0].rating === "3 out of 5 stars" &&
    one.cards[0].images === 0 && !one.cards[0].quoteOverflows && one.cards[0].captionInside &&
    one.cards[0].width === 340 && one.cards[0].height >= 515, JSON.stringify(one.cards[0]));
  check("homepage summary uses real CMS rating and count, not the sample 4.9/312",
    one.figures[1] === String(recordsBefore.totalDocs + 1) &&
    one.captions[1] === (recordsBefore.totalDocs ? "customer testimonials" : "customer testimonial") &&
    (!recordsBefore.totalDocs || one.figures[0] !== "4.9") &&
    (recordsBefore.totalDocs ? one.cards.length === recordsBefore.totalDocs + 1 : one.cards.length === 1));
  check("section heading and structural classes did not change", one.label === before.label);

  await api("PATCH", `testimonials/${first.id}`, { rating: "4", content: `Updated from the admin: lovely gift. ${suffix}` });
  const updated = await homepage(page);
  check("editing a testimonial refreshes its content and stars",
    updated.cards[0]?.quote?.includes("Updated from the admin") && updated.cards[0]?.stars === "★★★★☆" &&
    updated.cards[0]?.rating === "4 out of 5 stars");

  const second = await api("POST", "testimonials", {
    customerName: `Asha QA ${suffix}`, rating: "2",
    content: `A second honest testimonial. ${suffix}`, boughtProduct: "Soap Gift Box — Trio",
  });
  createdIds.push(second.doc.id);
  const two = await homepage(page);
  check("adding another testimonial updates the visible count and newest-first order",
    two.figures[1] === String(recordsBefore.totalDocs + 2) &&
    two.cards[0]?.name === `Asha QA ${suffix}` && two.cards[0].stars === "★★☆☆☆" &&
    two.cards[1]?.name === firstData.customerName && two.captions[1] === "customer testimonials");
  if (!recordsBefore.totalDocs) check("average reflects both real ratings", two.figures[0] === "3.0");

  await page.setViewport({ width: 390, height: 844 });
  const mobile = await homepage(page);
  // Cards are device-responsive now: width tracks the viewport (72vw,
  // clamped 260–320px) and height is a 360px floor that grows with the
  // copy — never the old fixed 260×323 that clipped long quotes. Every
  // card must fit its copy fully inside the border at this size.
  check("mobile cards are fluid-width, at least 360px tall, with nothing clipped",
    mobile.cards.length > 0 && mobile.cards.every((card) =>
      card.width >= 260 && card.width <= 320 && card.height >= 360 &&
      !card.quoteOverflows && card.captionInside), JSON.stringify(mobile.cards.map((c) => [Math.round(c.width), Math.round(c.height)])));

  // Small tablet in portrait (768px falls in the ≤809 fluid band) and
  // tablet in landscape (1024px, the 810–1199 band) previously inherited
  // phone/desktop fixed heights; both must grow with their copy too.
  await page.setViewport({ width: 768, height: 1024 });
  const smallTablet = await homepage(page);
  check("portrait tablet cards fit their copy without clipping",
    smallTablet.cards.length > 0 && smallTablet.cards.every((card) =>
      card.width <= 340 && card.height >= 360 && !card.quoteOverflows && card.captionInside),
    JSON.stringify(smallTablet.cards.map((c) => [Math.round(c.width), Math.round(c.height)])));
  await page.setViewport({ width: 1024, height: 768 });
  const tablet = await homepage(page);
  check("landscape tablet cards fit their copy without clipping",
    tablet.cards.length > 0 && tablet.cards.every((card) =>
      card.width <= 340 && card.height >= 460 && !card.quoteOverflows && card.captionInside),
    JSON.stringify(tablet.cards.map((c) => [Math.round(c.width), Math.round(c.height)])));

  for (const id of [...createdIds].reverse()) {
    await api("DELETE", `testimonials/${id}`);
    createdIds.splice(createdIds.indexOf(id), 1);
  }
  const restored = await homepage(page);
  check("removing QA entries restores the previous storefront content",
    JSON.stringify(restored.cards.map((card) => card.name)) ===
    JSON.stringify(before.cards.map((card) => card.name)) &&
    JSON.stringify(restored.figures) === JSON.stringify(before.figures));
  console.log(`\n${passed} Testimonials admin, validation and homepage checks passed.`);
} finally {
  // Saving through the form may succeed even if navigation/test polling fails
  // before its new ID was captured. Find only this run's unique names.
  const cleanupIds = new Set(createdIds);
  if (token) {
    for (const name of [`Nima QA ${suffix}`, `Asha QA ${suffix}`]) {
      try {
        const result = await api("GET", `testimonials?where[customerName][equals]=${encodeURIComponent(name)}&limit=10`);
        result.docs.forEach((doc) => cleanupIds.add(doc.id));
      } catch (error) { console.error(`Could not look up temporary testimonial ${name}:`, error); process.exitCode = 1; }
    }
  }
  for (const id of cleanupIds) {
    try { await api("DELETE", `testimonials/${id}`); }
    catch (error) { console.error(`Could not remove temporary testimonial ${id}:`, error); process.exitCode = 1; }
  }
  try {
    if (userId) await db.execute({ sql: "DELETE FROM users WHERE id = ?", args: [userId] });
  } catch (error) { console.error("Could not remove temporary admin:", error); process.exitCode = 1; }
  await browser?.close();
  db.close();
}
