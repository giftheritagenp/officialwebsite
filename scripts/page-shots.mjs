/**
 * Screenshots for inner routes.
 *   node scripts/page-shots.mjs [width]
 * Writes audit/screens/pages/<slug>-<width>.png
 */
import { mkdir } from "node:fs/promises";
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const width = Number(process.argv[2] ?? 1440);

const routes = [
  ["shop", "/shop"],
  ["product", "/shop/himalayan-cedar-candle"],
  ["collection", "/collection"],
  ["occasions", "/occasions"],
  ["journal", "/journal"],
  ["article", "/journal/candle-care"],
  ["about", "/about"],
  ["help", "/help"],
  ["bag", "/bag"],
  ["notfound", "/nope"],
];

const browser = await puppeteer.launch({
  args: chromium.args,
  executablePath: await chromium.executablePath(),
  headless: true,
});
const page = await browser.newPage();
await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
await mkdir("audit/screens/pages", { recursive: true });

for (const [name, path] of routes) {
  await page.goto(BASE + path, { waitUntil: "networkidle2" });
  await page.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 250));
  await page.screenshot({
    path: `audit/screens/pages/${name}-${width}.png`,
    fullPage: true,
  });
  console.log(`${name.padEnd(10)} ${path}`);
}

await browser.close();
