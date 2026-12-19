#!/usr/bin/env node
/** Refresh the public, read-only admin tour screenshots from an ISOLATED demo.
 * Example:
 *   DATABASE_URI=file:./.arena/crm-screenshot/payload.db QA_ADMIN_EMAIL=... \
 *     QA_ADMIN_PASSWORD=... node scripts/capture-admin-preview.mjs http://127.0.0.1:3231
 * The server must be a production build using that disposable database; this
 * script validates its records before writing anything to public/. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const base = new URL(process.argv[2] ?? "http://127.0.0.1:3231");
assert.ok(["127.0.0.1", "localhost"].includes(base.hostname) && base.protocol === "http:", "Use a local disposable preview only");
assert.equal(process.env.DATABASE_URI, "file:./.arena/crm-screenshot/payload.db", "Never capture the main or a production database");
assert.ok(process.env.QA_ADMIN_EMAIL?.endsWith("@invalid.test"));
assert.ok(process.env.QA_ADMIN_PASSWORD);
const out = "public/admin-preview";
const login = await fetch(new URL("/api/users/login", base), {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ email: process.env.QA_ADMIN_EMAIL, password: process.env.QA_ADMIN_PASSWORD }),
});
assert.equal(login.status, 200, "Disposable QA admin login");
const cookie = login.headers.getSetCookie().find((value) => value.startsWith("payload-token="))?.split(";")[0];
assert.ok(cookie, "Payload session cookie");
const list = async (slug) => {
  const response = await fetch(new URL(`/api/${slug}?limit=100&depth=0`, base), { headers: { Cookie: cookie } });
  assert.equal(response.status, 200, `Safe ${slug} fixture`);
  return (await response.json()).docs;
};
const [customers, orders, users, proofs, products, discounts, blogs, media] = await Promise.all([
  list("customers"), list("orders"), list("users"), list("payment-proofs"),
  list("products"), list("discounts"), list("blog-posts"), list("media"),
]);
assert.equal(customers.length, 2);
assert.ok(customers.every((doc) => doc.email?.endsWith("@example.invalid")));
assert.equal(orders.length, 4);
assert.ok(orders.every((doc) => doc.customerEmail?.endsWith("@example.invalid") && doc.customerName?.startsWith("Demo")));
assert.ok(users.length > 0 && users.every((doc) => doc.email?.endsWith("@invalid.test")));
assert.deepEqual([proofs.length, products.length, discounts.length, blogs.length, media.length], [0, 0, 0, 0, 0]);
await mkdir(out, { recursive: true });

const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const [name, value] = cookie.split("=");
  await page.setCookie({ name, value, domain: base.hostname, path: "/" });
  await page.setViewport({ width: 1440, height: 960, deviceScaleFactor: 1 });
  const shot = async (path, file, height = 960) => {
    await page.setViewport({ width: 1440, height, deviceScaleFactor: 1 });
    const response = await page.goto(new URL(path, base).href, { waitUntil: "networkidle2", timeout: 60000 });
    assert.equal(response.status(), 200, `${file}: admin screen`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => document.querySelector("aside.nav")?.inert === false, { timeout: 15000 });
    await new Promise((resolve) => setTimeout(resolve, 250));
    assert.ok(await page.$(".nav__wrap #nav-blog-posts"), `${file}: refreshed Blog row`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, `${file}: no overflow`);
    await page.screenshot({ path: `${out}/${file}.png` });
    console.log(`Captured ${file}`);
  };
  // Current shop-operations destinations and the four secondary CMS screens.
  for (const [file, path] of [
    ["20-home", "/admin"],
    ["21-products", "/admin/collections/products"],
    ["22-orders", "/admin/collections/orders"],
    ["23-discounts", "/admin/collections/discounts"],
    ["24-collections", "/admin/collections/product-collections"],
    ["25-occasions", "/admin/collections/occasions"],
    ["26-media", "/admin/collections/media"],
    ["27-payment-proofs", "/admin/collections/payment-proofs"],
    ["28-blog", "/admin/collections/blog-posts"],
    ["29-announcements", "/admin/collections/announcements"],
    ["34-code-snippets", "/admin/globals/code-snippets"],
    ["35-users", "/admin/collections/users"],
    ["36-testimonials", "/admin/collections/testimonials"],
    ["37-store-settings", "/admin/globals/store-settings"],
    ["38-collection-page", "/admin/globals/collection-page"],
    ["39-occasions-page", "/admin/globals/occasions-page"],
    ["40-products-editor", "/admin/collections/products/create"],
    ["41-blog-editor", "/admin/collections/blog-posts/create"],
    ["43-discounts-editor", "/admin/collections/discounts/create"],
  ]) {
    await shot(path, file);
    if (file === "40-products-editor") {
      await page.evaluate(() => {
        const tab = [...document.querySelectorAll(".tabs-field__tab-button")].find((button) => button.textContent.trim() === "Gifting");
        if (!tab) throw new Error("Product Gifting tab is missing");
        tab.click();
      });
      await page.waitForFunction(() => document.querySelector("#field-featuredBestSeller")?.getClientRects().length);
      await page.screenshot({ path: `${out}/45-products-gifting.png` });
      console.log("Captured 45-products-gifting");
    }
  }

  // The existing CRM screenshots are refreshed too, so the new Blog row is
  // present in every current sidebar. Scrolling these panels cannot send data.
  await shot("/admin/crm", "10-crm-overview");
  for (const [file, id] of [["32-crm-readiness", "crm-readiness"], ["14-crm-recovery", "crm-operations"]]) {
    await page.evaluate((selector) => {
      const section = document.getElementById(selector);
      if (!section) throw new Error(`Missing CRM panel: ${selector}`);
      window.scrollTo({ top: window.scrollY + section.getBoundingClientRect().top - 25, behavior: "instant" });
    }, id);
    await new Promise((resolve) => setTimeout(resolve, 200));
    await page.screenshot({ path: `${out}/${file}.png` });
    console.log(`Captured ${file}`);
  }
  // The privacy section is short and near the bottom of the CRM page. Crop
  // just that panel rather than repeating most of the recovery screenshot.
  const privacyPanel = await page.$("#crm-privacy");
  assert.ok(privacyPanel, "CRM privacy guidance");
  await privacyPanel.screenshot({ path: `${out}/33-crm-privacy.png` });
  console.log("Captured 33-crm-privacy (panel only)");
  for (const [file, path] of [
    ["11-crm-acquisition", "/admin/collections/customers?where[journeySegment][equals]=acquisition"],
    ["12-crm-retention", "/admin/collections/customers?where[journeySegment][equals]=retention"],
    ["30-crm-customers", "/admin/collections/customers"],
    ["31-crm-saved-bags", "/admin/collections/saved-carts"],
    ["13-crm-deliveries", "/admin/collections/crm-events"],
  ]) await shot(path, file);
  await shot("/admin/crm", "16-sidebar-order", 1000);
  await page.click(".ghn-nav-crm > summary");
  await page.waitForFunction(() => !document.querySelector(".ghn-nav-crm")?.open);
  await new Promise((resolve) => setTimeout(resolve, 180));
  await page.screenshot({ path: `${out}/16-sidebar-order.png` });

  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await page.goto(new URL("/admin/crm", base).href, { waitUntil: "networkidle2" });
  await page.click(".app-header__mobile-nav-toggler");
  await page.waitForFunction(() => document.querySelector("aside.nav")?.inert === false);
  await new Promise((resolve) => setTimeout(resolve, 440));
  assert.ok(await page.$(".ghn-nav-crm[open]"), "Phone CRM submenu");
  await page.screenshot({ path: `${out}/15-crm-mobile-menu.png` });

  // Show the line-item inputs without publishing a fabricated order item.
  // Adding an array row changes only the browser form state. Capture this
  // last: closing the browser discards the unsaved draft; no Save request runs.
  await shot(`/admin/collections/orders/${orders[0].id}`, "42-order-detail");
  await page.click("#field-items .array-field__add-row");
  await page.waitForFunction(() => document.querySelector("#field-items")?.querySelector("input"));
  await page.evaluate(() => {
    const items = document.getElementById("field-items");
    window.scrollTo({ top: window.scrollY + items.getBoundingClientRect().top - 70, behavior: "instant" });
  });
  await page.screenshot({ path: `${out}/44-order-items.png` });
  console.log("Captured 44-order-items (unsaved illustrative form)");
  assert.deepEqual(errors, [], "No screenshot page errors");
  console.log("All tour screenshots come from the isolated synthetic demo.");
} finally {
  await browser.close();
}
