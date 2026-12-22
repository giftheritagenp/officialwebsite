#!/usr/bin/env node
/**
 * Click-to-content timing: what a visitor feels when they tap a card or a link.
 *
 * Walks one journey through the storefront in headless Chrome. Before every
 * click it lets the page go quiet (so Next.js can prefetch, as it would while
 * someone reads), clicks a real link, and times until the destination's own
 * content is on screen. It also reports whether the click caused a full page
 * reload instead of a client-side transition.
 *
 * Usage:
 *   BASE_URL=https://www.giftheritagenepal.com node scripts/perf-navigation.mjs
 *   BASE_URL=http://localhost:3000 node scripts/perf-navigation.mjs --latency 100
 *
 * `--latency` adds that many ms to every request (useful against localhost).
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const latencyFlag = process.argv.indexOf("--latency");
const LATENCY = latencyFlag >= 0 ? Number(process.argv[latencyFlag + 1]) : 0;

const heading = (text) => `[...document.querySelectorAll("main h1")].some((h) => h.textContent.trim() === ${JSON.stringify(text)})`;
const has = (selector) => `Boolean(document.querySelector(${JSON.stringify(selector)}))`;
const productPage = has("main dl");
const articlePage = has('main a[href="/journal"]');

/** Each step: the link to click and the proof the destination has rendered. */
const JOURNEY = [
  { name: "Home → product card", link: 'main a[href^="/shop/"]', ready: productPage },
  { name: "Product → Shop (menu)", link: 'header a[href="/shop"]', ready: `${heading("Shop")} && ${has('main a[href^="/shop/"]')}` },
  { name: "Shop → category filter", link: 'main a[href^="/shop?category="]', ready: `${has('main a[aria-current="page"][href^="/shop?category="]')}` },
  { name: "Filter → product card", link: 'main a[href^="/shop/"]', ready: productPage },
  { name: "Product → related product", link: 'main section a[href^="/shop/"]', ready: productPage },
  { name: "Product → Collection (menu)", link: 'header a[href="/collection"]', ready: `${heading("Collection")} && ${has('main a[href^="/shop/"]')}` },
  { name: "Collection → Occasions (menu)", link: 'header a[href="/occasions"]', ready: `${heading("Occasions")} && ${has('main a[href^="/shop/"]')}` },
  { name: "Occasions → Journal (menu)", link: 'header a[href="/journal"]', ready: `${heading("Journal")} && ${has('main a[href^="/journal/"]')}` },
  { name: "Journal → article", link: 'main a[href^="/journal/"]', ready: articlePage },
  { name: "Article → Home (logo)", link: 'header a[href="/"]', ready: has('section a[href^="/collection?category="]') },
  { name: "Home → category tile", link: 'a[href^="/collection?category="]', ready: `${heading("Collection")} && ${has('main a[href^="/shop/"]')}` },
];

async function firstVisible(page, selector) {
  for (const handle of await page.$$(selector)) {
    if (await handle.isVisible()) return handle;
  }
  return null;
}

const browser = await puppeteer.launch({
  args: chromium.args,
  executablePath: await chromium.executablePath(),
  headless: true,
  defaultViewport: { width: 1366, height: 900 },
});

try {
  const page = await browser.newPage();
  if (LATENCY > 0) await page.emulateNetworkConditions({ latency: LATENCY, download: -1, upload: -1 });
  await page.goto(`${BASE}/`, { waitUntil: "networkidle0", timeout: 60_000 });

  console.log(`${BASE}  (added latency: ${LATENCY}ms)`);
  const results = [];
  for (const step of JOURNEY) {
    await page.waitForNetworkIdle({ idleTime: 750, timeout: 30_000 }).catch(() => {});
    const link = await firstVisible(page, step.link);
    if (!link) {
      console.log(`${step.name.padEnd(32)} skipped (no ${step.link} on this page)`);
      continue;
    }
    const href = await link.evaluate((a) => a.getAttribute("href"));
    await link.evaluate((a) => a.scrollIntoView({ block: "center" }));
    await page.waitForNetworkIdle({ idleTime: 500, timeout: 30_000 }).catch(() => {});
    await page.evaluate(() => { window.__sameDocument = true; });
    const arrived = `(() => location.pathname + location.search === ${JSON.stringify(href)} && ${step.ready})()`;
    const started = performance.now();
    await link.evaluate((a) => a.click());
    await page.waitForFunction(arrived, { polling: 16, timeout: 60_000 });
    const ms = Math.round(performance.now() - started);
    const reload = !(await page.evaluate(() => Boolean(window.__sameDocument)));
    results.push(ms);
    console.log(`${step.name.padEnd(32)} ${String(ms).padStart(6)}ms  ${reload ? "FULL RELOAD" : "in-app"}  ${href}`);
  }
  results.sort((a, b) => a - b);
  console.log(`\nmedian ${results[Math.floor(results.length / 2)]}ms, slowest ${results.at(-1)}ms over ${results.length} clicks`);
} finally {
  await browser.close();
}
