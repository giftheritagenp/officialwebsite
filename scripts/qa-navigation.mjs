#!/usr/bin/env node
/** Browser smoke test for the authenticated CRM sidebar and the storefront
 * bottom navigation. Use only a disposable DB and a test admin account.
 * No orders are placed and no CRM provider is contacted. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const axeSource = await readFile(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const auditCrm = async (page) => {
  await page.evaluate(axeSource);
  return page.evaluate(async () => {
    const report = await axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] },
    });
    return report.violations.map((violation) => violation.id);
  });
};

const base = (process.argv[2] ?? "http://127.0.0.1:3228").replace(/\/$/, "");
const { QA_ADMIN_EMAIL, QA_ADMIN_PASSWORD } = process.env;
if (!QA_ADMIN_EMAIL || !QA_ADMIN_PASSWORD) {
  throw new Error("Set QA_ADMIN_EMAIL and QA_ADMIN_PASSWORD for a disposable test admin.");
}

const browser = await puppeteer.launch({
  args: chromium.args, executablePath: await chromium.executablePath(), headless: true,
});
let passes = 0;
function check(label, condition) {
  assert.ok(condition, label);
  passes++;
  console.log(`PASS  ${label}`);
}
const pause = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

try {
  const page = await browser.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.setViewport({ width: 1440, height: 900 });

  await page.goto(`${base}/admin/crm`, { waitUntil: "networkidle2" });
  check("anonymous CRM view redirects to login", new URL(page.url()).pathname === "/admin/login");
  check("anonymous view never renders readiness", await page.$("#readiness-heading") === null);

  const login = await fetch(`${base}/api/users/login`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: QA_ADMIN_EMAIL, password: QA_ADMIN_PASSWORD }),
  });
  check("disposable admin authenticates", login.status === 200);
  const cookie = login.headers.getSetCookie().find((value) => value.startsWith("payload-token="))?.split(";")[0];
  assert.ok(cookie, "Payload session cookie missing");
  const [name, value] = cookie.split("=");
  await page.setCookie({ name, value, domain: new URL(base).hostname, path: "/" });

  await page.goto(`${base}/admin`, { waitUntil: "networkidle2" });
  // Payload animates its sidebar width once hydrated. Wait for the interactive
  // rail before clicking a nested disclosure in a headless browser.
  await pause(650);
  const nav = await page.evaluate(() => {
    const sidebar = document.querySelector(".nav__wrap");
    const crm = sidebar?.querySelector(".ghn-nav-crm");
    const rows = [...(sidebar?.querySelector(".ghn-nav-menu")?.children ?? [])].filter(
      (node) => node.matches(".nav__link, .ghn-nav-crm"));
    return {
      crmCount: sidebar?.querySelectorAll(".ghn-nav-crm").length,
      defaultRows: ["customers", "saved-carts", "crm-events"].filter((slug) =>
        sidebar?.querySelector(`#nav-${slug}`)),
      nativeGroups: sidebar?.querySelectorAll(".nav-group").length,
      visible: crm && getComputedStyle(crm).display !== "none",
      labels: rows.map((row) => row.querySelector(".nav__link-label")?.textContent.trim()),
      positions: rows.map((row) => row.getBoundingClientRect().top),
      more: sidebar?.querySelector(".ghn-nav-more")?.open,
      open: crm?.open,
    };
  });
  const expectedRows = ["Home", "Products", "Orders", "Discounts", "Collections", "Occasions",
    "Media", "Payment Proofs", "CRM", "Blog", "Announcements", "Code Snippets", "Users"];
  check("backend has thirteen primary rows in DOM and visual order: CRM ninth, Blog tenth",
    nav.labels.join("|") === expectedRows.join("|") &&
    nav.positions.every((top, index) => index === 0 || top > nav.positions[index - 1]));
  check("CRM is one collapsed disclosure; other CMS tools are secondary, not duplicate native rows",
    nav.crmCount === 1 && nav.visible && nav.nativeGroups === 0 &&
    nav.defaultRows.length === 0 && !nav.open && !nav.more);
  await page.$eval("#nav-media", (node) => node.focus());
  await page.keyboard.press("Tab");
  check("keyboard order follows Media → Payment Proofs",
    await page.evaluate(() => document.activeElement?.id === "nav-payment-proofs"));
  await page.keyboard.press("Tab");
  check("keyboard order follows Payment Proofs → CRM",
    await page.evaluate(() => document.activeElement?.matches(".ghn-nav-crm__toggle")));
  await page.keyboard.press("Tab");
  check("keyboard order follows CRM → Blog",
    await page.evaluate(() => document.activeElement?.id === "nav-blog-posts"));
  check("pinned laptop sidebar is interactive, not Payload-inert",
    await page.$eval("aside.nav", (node) => !node.inert));
  await page.click(".ghn-nav-more > summary");
  check("unlisted CMS tools stay reachable under More tools",
    await page.$eval(".ghn-nav-more", (node) => node.open) &&
    (await page.$$eval(".ghn-nav-more__links a", (nodes) => nodes.map((node) => node.textContent.trim()))).join("|") ===
    "Testimonials|Store settings|Collection page|Occasions page");
  await page.click("#nav-testimonials");
  await page.waitForFunction(() => location.pathname === "/admin/collections/testimonials");
  check("an extra CMS route opens with its disclosure expanded",
    await page.$eval(".ghn-nav-more", (node) => node.open));
  await page.click("#nav-blog-posts");
  await page.waitForFunction(() => location.pathname === "/admin/collections/blog-posts");
  check("Blog opens as a primary row outside More tools",
    await page.$('a#nav-blog-posts[aria-current="page"]') !== null &&
    await page.$(".ghn-nav-more__links #nav-blog-posts") === null);
  await page.goto(`${base}/admin`, { waitUntil: "networkidle2" });
  await pause(650);
  await page.click(".ghn-nav-crm > summary");
  check("CRM disclosure opens by click", await page.$eval(".ghn-nav-crm", (node) => node.open));
  await page.$eval(".ghn-nav-crm > summary", (node) => node.focus());
  await page.keyboard.press("Space");
  check("CRM disclosure closes with Space", !await page.$eval(".ghn-nav-crm", (node) => node.open));
  await page.keyboard.press("Enter");
  check("CRM disclosure reopens with Enter", await page.$eval(".ghn-nav-crm", (node) => node.open));
  await page.click('.ghn-nav-crm__link[href="/admin/crm"]');
  await page.waitForFunction(() => location.pathname === "/admin/crm");
  check("overview uses authenticated Payload admin shell and reports local readiness",
    await page.$(".template-default .nav__wrap") !== null &&
    await page.$("main #readiness-heading") !== null &&
    await page.$(".ghn-nav-crm[open]") !== null);
  check("private CRM view is named and excluded from search indexing",
    await page.$eval('meta[name="robots"]', (meta) => meta.content.includes("noindex")) &&
    await page.title() === "CRM — Gift Heritage Nepal");
  check("desktop CRM view passes axe accessibility rules", (await auditCrm(page)).length === 0);
  check("admin has queue controls; no secret field is rendered",
    await page.$("xpath/.//button[contains(., 'Preview missing events')]") !== null &&
    (await page.$$eval(".ghn-nav-crm__link", (links) => links.map((link) => link.textContent.trim())))
      .includes("Queue recovery") &&
    await page.$('input[name="TWENTY_API_KEY"]') === null);

  for (const [label, segment] of [["Acquisition funnel", "acquisition"], ["Retention funnel", "retention"]]) {
    await page.goto(`${base}/admin/collections/customers?where[journeySegment][equals]=${segment}`, { waitUntil: "networkidle2" });
    const active = await page.$eval('.ghn-nav-crm__link[aria-current="page"]', (link) => link.textContent.trim());
    check(`${label} filter stays in CRM submenu`, active === label &&
      await page.$("#nav-customers") === null && await page.$(".ghn-nav-crm[open]") !== null);
  }
  for (const path of ["saved-carts", "crm-events"]) {
    const response = await page.goto(`${base}/admin/collections/${path}`, { waitUntil: "networkidle2" });
    check(`backend ${path} list route available`, response.status() === 200 &&
      await page.$(".ghn-nav-crm[open]") !== null && await page.$(`#nav-${path}`) === null);
  }

  // Payload normally closes its rail through 1440px. The existing desktop
  // admin theme pins that rail from 1025px; verify the Nav context agrees at
  // either side of BOTH breakpoints and existing non-CRM rows still work.
  for (const width of [1025, 1280, 1440, 1441]) {
    await page.setViewport({ width, height: 900 });
    await page.goto(`${base}/admin`, { waitUntil: "networkidle2" });
    await page.waitForFunction(() => {
      const rail = document.querySelector("aside.nav");
      return rail && !rail.inert && rail.getClientRects().length > 0;
    });
    await pause(450);
    await page.click(".ghn-nav-crm > summary");
    check(`${width}px: pinned CRM dropdown is clickable`, await page.$eval(".ghn-nav-crm", (node) => node.open));
  }
  await page.click("#nav-orders");
  await page.waitForFunction(() => location.pathname === "/admin/collections/orders");
  check("Orders opens as the third primary row and stays selected",
    await page.$('a#nav-orders[aria-current="page"]') !== null);

  // On a phone and tablet the admin sidebar is NOT pinned. Its real hamburger
  // must open the nav (and remove Payload's inert state) before CRM can be
  // operated. Clipping the open grid prevents it from scrolling offscreen.
  for (const width of [320, 375, 768, 1024]) {
    await page.setViewport({ width, height: 900 });
    await page.goto(`${base}/admin`, { waitUntil: "networkidle2" });
    await page.waitForFunction(() => document.querySelector("aside.nav")?.inert);
    await page.click(width <= 768 ? ".app-header__mobile-nav-toggler" : ".template-default__nav-toggler");
    await page.waitForFunction(() => document.querySelector("aside.nav")?.inert === false);
    await pause(400); // wait for Payload's off-canvas grid transition
    const mobileRows = await page.$$eval(".ghn-nav-menu > .nav__link, .ghn-nav-menu > .ghn-nav-crm",
      (nodes) => nodes.map((node) => node.querySelector(".nav__link-label")?.textContent.trim()));
    check(`${width}px: drawer preserves the thirteen-row hierarchy`, mobileRows.join("|") === expectedRows.join("|"));
    await page.click(".ghn-nav-crm > summary");
    const state = await page.evaluate(() => {
      window.scrollTo({ left: 1000, top: 0, behavior: "instant" });
      return {
        open: document.querySelector(".ghn-nav-crm")?.open,
        x: window.scrollX,
        width: document.documentElement.scrollWidth,
      };
    });
    check(`${width}px: hamburger exposes clickable CRM without horizontal scroll`,
      state.open && state.x === 0 && state.width <= width + 1);
    await page.click('.ghn-nav-crm__link[href="/admin/crm"]');
    await page.waitForFunction(() => location.pathname === "/admin/crm");
    check(`${width}px: CRM submenu opens the backend view`, await page.$("#readiness-heading") !== null &&
      await page.$('nav[aria-label="Mobile quick navigation"]') === null);
    if (width === 375) {
      await page.click(".app-header__mobile-nav-toggler");
      await pause(400);
      check("phone CRM view with drawer open passes axe accessibility rules",
        (await auditCrm(page)).length === 0);
      // The thirteenth row is below the expanded CRM on a phone; scroll the
      // drawer itself as a person would, rather than asking Puppeteer to move
      // the entire admin document behind the drawer.
      await page.$eval(".nav__scroll", (drawer) => {
        drawer.scrollTop += drawer.querySelector("#nav-users").getBoundingClientRect().bottom -
          drawer.getBoundingClientRect().bottom + 20;
      });
      await page.waitForFunction(() => document.querySelector("#nav-users")?.getBoundingClientRect().bottom <= innerHeight);
      await page.click("#nav-users");
      await page.waitForFunction(() => location.pathname === "/admin/collections/users");
      check("phone can reach Users after scrolling past the CRM submenu",
        await page.$('a#nav-users[aria-current="page"]') !== null);
    }
  }

  // Each viewport has a fresh storefront navigation state. The bar must stay
  // fixed to the viewport, must not hide the last footer link, and must never
  // appear alongside the desktop bag link.
  for (const width of [320, 375, 768, 1024, 1280]) {
    await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
    await page.goto(`${base}/bag`, { waitUntil: "networkidle2" });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await pause();
    const state = await page.evaluate(() => {
      const bar = document.querySelector('nav[aria-label="Mobile quick navigation"]');
      const navRect = bar?.getBoundingClientRect();
      const wordmark = document.querySelector("footer a.mona");
      const desktopBag = document.querySelector('nav[aria-label="Primary"] a[href="/bag"]');
      return {
        labels: [...(bar?.querySelectorAll("a") ?? [])].map((link) => link.textContent.trim().toLowerCase()),
        barVisible: !!bar && getComputedStyle(bar).display !== "none",
        bottom: navRect?.bottom,
        top: navRect?.top,
        wordmarkBottom: wordmark?.getBoundingClientRect().bottom,
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        desktopBagVisible: !!desktopBag && desktopBag.getClientRects().length > 0,
      };
    });
    check(`${width}px: Home/Shop/Bag only at phone/tablet widths`,
      state.barVisible === (width <= 1024) &&
      state.desktopBagVisible === (width > 1024) &&
      state.labels.join(",") === "home,shop,bag" &&
      !state.overflow && (width > 1024 ||
        (Math.abs(state.bottom - 900) < 1 && state.wordmarkBottom <= state.top)));
  }

  await page.setViewport({ width: 375, height: 900, deviceScaleFactor: 1 });
  await page.goto(`${base}/shop/himalayan-cedar-candle`, { waitUntil: "networkidle2" });
  const addButton = await page.$("xpath/.//button[contains(., 'Add to bag')]");
  assert.ok(addButton, "Add to bag is missing");
  await addButton.click();
  await page.waitForFunction(() => document.querySelector('nav[aria-label="Mobile quick navigation"] a[href="/bag"]')?.getAttribute("aria-label") === "Bag, 1 item");
  check("mobile Bag count reacts to cart changes", await page.$('nav[aria-label="Mobile quick navigation"] a[href="/bag"] span[aria-hidden="true"]') !== null);
  await page.click('nav[aria-label="Mobile quick navigation"] a[href="/bag"]');
  await page.waitForFunction(() => location.pathname === "/bag");
  check("mobile Bag opens in one tap and marks current page",
    await page.$('nav[aria-label="Mobile quick navigation"] a[href="/bag"][aria-current="page"]') !== null);
  await page.click('button[aria-label="Open menu"]');
  check("open hamburger dialog hides bottom bar", await page.$('[role="dialog"]') !== null &&
    await page.$('nav[aria-label="Mobile quick navigation"]') === null);
  await page.keyboard.press("Escape");
  await pause(350);
  check("Escape restores bottom bar", await page.$('nav[aria-label="Mobile quick navigation"]') !== null);
  check("browser has no uncaught navigation errors", pageErrors.length === 0);

  console.log(`Navigation smoke passed: ${passes} checks.`);
} finally {
  await browser.close();
}
