/**
 * Capture per-section screenshots for visual review.
 * Usage: node scripts/shots.mjs [width]
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const width = Number(process.argv[2] ?? 1440);
const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000/";
const OUT = path.join(process.cwd(), "audit", "screens", String(width));

const NAMES = [
  "hero",
  "new-arrivals",
  "categories",
  "strip-marquee",
  "editorial",
  "bestsellers",
  "process",
  "reviews",
  "lookbook",
  "journal",
  "instagram",
  "next-drop",
  "newsletter",
  "footer",
];

const browser = await puppeteer.launch({
  args: chromium.args,
  executablePath: await chromium.executablePath(),
  headless: true,
});
const page = await browser.newPage();
await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
await page.goto(BASE_URL, { waitUntil: "networkidle2", timeout: 60000 });
await mkdir(OUT, { recursive: true });

// Header sits outside <main>; capture it separately at scroll 0.
const header = await page.$("header");
if (header) await header.screenshot({ path: path.join(OUT, "00-header.png") });

const handles = await page.$$("main > *");
console.log(`main children: ${handles.length}`);

for (let i = 0; i < handles.length; i++) {
  const name = NAMES[i] ?? `block-${i}`;
  await handles[i].evaluate((el) => el.scrollIntoView({ block: "center" }));
  await new Promise((r) => setTimeout(r, 650));
  await handles[i].screenshot({ path: path.join(OUT, `${String(i + 1).padStart(2, "0")}-${name}.png`) });
}

// Footer lives outside <main>.
const footer = await page.$("footer");
if (footer) {
  await footer.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await new Promise((r) => setTimeout(r, 700));
  await footer.screenshot({ path: path.join(OUT, `${width}-footer.png`) });
}

await browser.close();
console.log(`Sections written to ${OUT}`);
