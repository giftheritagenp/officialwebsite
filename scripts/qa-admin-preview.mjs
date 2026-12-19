#!/usr/bin/env node
/** Public tour smoke test. It never logs in or makes a write request. */
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";

import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const base = (process.argv[2] ?? "http://127.0.0.1:3231").replace(/\/$/, "");
const axeSource = await readFile(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const dataSource = await readFile("src/app/(preview)/admin-preview/tour-data.ts", "utf8");
let passes = 0;
const check = (label, condition) => { assert.ok(condition, label); passes++; console.log(`PASS ${label}`); };
const expected = ["Home", "Products", "Orders", "Discounts", "Collections", "Occasions", "Media",
  "Payment Proofs", "CRM", "Blog", "Announcements", "Code Snippets", "Users"];

// All views must have a real static asset; historic CMS captures must not be
// silently substituted when a current demo screenshot is missing. Legacy
// order/proof images with plausible buyer details must not be publicly served.
const expectedAssets = new Set();
for (const [fn, suffix] of [["current", "png"], ["historical", "jpg"]]) {
  const matches = [...dataSource.matchAll(new RegExp(`${fn}\\("([\\w-]+)"`, "g"))];
  for (const [, filename] of matches) {
    const asset = `${filename}.${suffix}`;
    expectedAssets.add(asset);
    const response = await fetch(`${base}/admin-preview/${asset}`);
    check(`${asset} is a public, static image`, response.status === 200 &&
      response.headers.get("content-type")?.startsWith("image/") &&
      Number(response.headers.get("content-length")) > 1000);
    await response.arrayBuffer();
  }
}
check("only curated, referenced screenshots are shipped",
  (await readdir("public/admin-preview")).sort().join("|") === [...expectedAssets].sort().join("|"));
for (const asset of ["00-sign-in.jpg", "05-orders.jpg", "06-order-detail.jpg", "09-payment-proofs.jpg"]) {
  const response = await fetch(`${base}/admin-preview/${asset}`);
  check(`legacy ${asset} is not publicly served`, response.status === 404);
}

const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
try {
  const page = await browser.newPage();
  const errors = [];
  const privateCalls = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (/\/api\//.test(path) || path === "/admin" || path.startsWith("/admin/")) privateCalls.push(request.url());
  });
  const axe = async () => {
    await page.evaluate(axeSource);
    return page.evaluate(async () => (await axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] },
    })).violations.map((violation) => violation.id));
  };
  await page.setViewport({ width: 1440, height: 900 });
  const response = await page.goto(`${base}/admin-preview`, { waitUntil: "networkidle2" });
  check("public read-only tour loads without login or redirects", response.status() === 200 &&
    new URL(page.url()).pathname === "/admin-preview");
  check("tour has noindex/nofollow, its own root layout and no storefront nav",
    await page.$eval('meta[name="robots"]', (meta) => meta.content.includes("noindex") && meta.content.includes("nofollow")) &&
    await page.$("nav[aria-label='Primary']") === null && await page.$("nav[aria-label='Mobile quick navigation']") === null);
  check("only a static screenshot and the zoom button render, never admin forms",
    await page.$("input, textarea, select, form, iframe") === null &&
    (await page.$$eval("figure img", (imgs) => imgs.length)) === 1 &&
    await page.$("figure button") !== null);
  const labels = await page.$$eval('nav[aria-label="Backend tour sections"] > ol > li > a',
    (links) => links.map((link) => link.querySelector("span:nth-child(2)")?.textContent.trim()));
  check("13 main sections match real admin order, with Blog right after CRM", labels.join("|") === expected.join("|"));
  check("initial screen is Home with current synthetic image",
    await page.$('nav[aria-label="Backend tour sections"] a[aria-current="page"][href="/admin-preview"]') !== null &&
    await page.$('figure img[src="/admin-preview/20-home.png"]') !== null &&
    (await page.$eval("figure img", (img) => img.complete && img.naturalWidth > 0)));
  check("desktop tour has no axe A/AA or best-practice violations", (await axe()).length === 0);

  await page.click('nav[aria-label="Backend tour sections"] a[href="/admin-preview?screen=blog"]');
  check("Blog switches instantly in this page with active nav, caption and screenshot",
    new URL(page.url()).searchParams.get("screen") === "blog" &&
    await page.$('figure img[src="/admin-preview/28-blog.png"]') !== null &&
    await page.$('nav[aria-label="Backend tour sections"] a[href="/admin-preview?screen=blog"][aria-current="page"]') !== null);
  await page.click('nav[aria-label="Views in Blog"] a[href="/admin-preview?screen=blog-editor"]');
  check("Blog editor is a separate inspectable view, not a working form",
    new URL(page.url()).searchParams.get("screen") === "blog-editor" &&
    await page.$('figure img[src="/admin-preview/41-blog-editor.png"]') !== null &&
    await page.$("input, textarea, form") === null);
  await page.evaluate(() => history.back());
  await page.waitForFunction(() => location.search === "?screen=blog" &&
    document.querySelector('figure img')?.getAttribute('src') === '/admin-preview/28-blog.png');
  check("browser Back restores the previous view", new URL(page.url()).searchParams.get("screen") === "blog");

  await page.click('nav[aria-label="Backend tour sections"] a[href="/admin-preview?screen=crm"]');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.click('nav[aria-label="Backend tour sections"] a[href="/admin-preview?screen=crm-privacy"]');
  check("sticky CRM sidebar brings a selected screenshot back into view",
    new URL(page.url()).searchParams.get("screen") === "crm-privacy" &&
    await page.$('figure img[src="/admin-preview/33-crm-privacy.png"]') !== null &&
    await page.$eval('section[aria-labelledby="section-title"]', (el) => {
      const top = el.getBoundingClientRect().top;
      return top >= 0 && top <= 30;
    }));
  const tabScroll = await page.evaluate(() => window.scrollY);
  await page.click('nav[aria-label="Views in CRM"] a[href="/admin-preview?screen=crm-acquisition"]');
  check("switching nearby screenshots does not jump above the view tabs",
    new URL(page.url()).searchParams.get("screen") === "crm-acquisition" &&
    Math.abs((await page.evaluate(() => window.scrollY)) - tabScroll) < 10);
  await page.click('nav[aria-label="Backend tour sections"] details > summary');
  await page.click('nav[aria-label="Backend tour sections"] a[href="/admin-preview?screen=store-settings"]');
  check("More tools are accessible in the same tour and stay expanded when selected",
    new URL(page.url()).searchParams.get("screen") === "store-settings" &&
    await page.$('nav[aria-label="Backend tour sections"] details[open]') !== null);
  await page.goto(`${base}/admin-preview?screen=products-gifting`, { waitUntil: "networkidle2" });
  check("direct historical view is explicitly marked as historical, not current",
    await page.$('figure img[src="/admin-preview/04-product-gifting.jpg"]') !== null &&
    (await page.$eval("figure", (figure) => figure.textContent)).includes("HISTORICAL CMS CAPTURE"));
  await page.goto(`${base}/admin-preview?screen=not-a-backend-screen`, { waitUntil: "networkidle2" });
  check("invalid URL selection safely falls back to Home", await page.$('figure img[src="/admin-preview/20-home.png"]') !== null);

  for (const width of [1440, 1024, 900, 768, 390, 320]) {
    await page.setViewport({ width, height: 860, deviceScaleFactor: 1 });
    await page.goto(`${base}/admin-preview?screen=crm`, { waitUntil: "networkidle2" });
    const state = await page.evaluate(() => ({
      overflows: document.documentElement.scrollWidth > innerWidth + 1,
      mobile: getComputedStyle(document.querySelector('nav[aria-label="Backend tour sections on mobile"]').closest('details')).display !== "none",
      figureLoaded: document.querySelector("figure img")?.complete && document.querySelector("figure img")?.naturalWidth > 0,
    }));
    check(`${width}px: screenshot loads without horizontal overflow; correct menu shown`,
      !state.overflows && state.figureLoaded && state.mobile === (width <= 900));
    if (width === 390) {
      await page.click('details:has(nav[aria-label="Backend tour sections on mobile"]) > summary');
      check("phone picker opens with all main sections", await page.$("details[open] nav[aria-label='Backend tour sections on mobile']") !== null &&
        (await page.$$eval("details[open] nav[aria-label='Backend tour sections on mobile'] > ol > li", (lis) => lis.length)) === 13);
      check("phone picker passes axe accessibility rules", (await axe()).length === 0);
      await page.click('nav[aria-label="Backend tour sections on mobile"] a[href="/admin-preview?screen=blog"]');
      check("choosing Blog closes the picker and keeps viewer on /admin-preview",
        await page.$("details[open] nav[aria-label='Backend tour sections on mobile']") === null &&
        new URL(page.url()).searchParams.get("screen") === "blog");
      await page.click("figure button");
      check("zoom opens a native dialog without leaving the page", await page.$("dialog[open]") !== null &&
        new URL(page.url()).pathname === "/admin-preview");
      await page.keyboard.press("Escape");
      check("Escape dismisses the zoom dialog", await page.$("dialog[open]") === null);
    }
  }
  check("the public tour calls no private API or admin routes", privateCalls.length === 0);
  check("browser has no uncaught tour errors", errors.length === 0);
  console.log(`Backend tour passed: ${passes} checks.`);
} finally {
  await browser.close();
}
