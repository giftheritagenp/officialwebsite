#!/usr/bin/env node
/**
 * Admin visual + overflow sweep. Logs in, then screenshots the dashboard, the
 * product list and a product edit view at 320 → 2560 px, reporting any
 * horizontal overflow (a scrollbar at any width is a layout bug).
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const base = process.argv[2] ?? "http://localhost:3000";
const OUT = process.argv[3] ?? "/tmp/admin-shots";
const email = process.env.SEED_ADMIN_EMAIL;
const password = process.env.SEED_ADMIN_PASSWORD;
if (!email || !password) throw new Error("Provide SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD for this disposable admin screenshot check.");

const widths = [320, 390, 768, 1024, 1440, 1920, 2560];
const views = [
  ["dashboard", "/admin"],
  ["products", "/admin/collections/products"],
  ["product-edit", "/admin/collections/products/1"],
  ["orders", "/admin/collections/orders"],
  ["snippets", "/admin/globals/code-snippets"],
];

const browser = await puppeteer.launch({
  args: chromium.args,
  executablePath: await chromium.executablePath(),
  headless: true,
});

const login = await fetch(`${base}/api/users/login`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ email, password }),
});
if (!login.ok) {
  console.error("login failed", login.status, await login.text());
  process.exit(1);
}
const cookie = login.headers.getSetCookie().find((c) => c.startsWith("payload-token="))?.split(";")[0];
if (!cookie) {
  console.error("no payload-token cookie");
  process.exit(1);
}
const [name, value] = cookie.split("=");
const host = new URL(base).hostname;

const page = await browser.newPage();
await page.setCookie({ name, value, domain: host, path: "/" });
const problems = [];

for (const [label, path] of views) {
  for (const width of widths) {
    await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
    await page.goto(`${base}${path}`, { waitUntil: "networkidle2", timeout: 120000 });
    await new Promise((r) => setTimeout(r, 700));
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      inner: window.innerWidth,
      title: document.title,
      bodyFont: getComputedStyle(document.body).fontFamily,
      headingFonts: [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].map(
        (heading) => getComputedStyle(heading).fontFamily,
      ),
    }));
    if (metrics.scrollWidth > metrics.inner + 1) {
      problems.push(`${label} @${width}px overflows: ${metrics.scrollWidth} > ${metrics.inner}`);
    }
    if (!metrics.bodyFont.startsWith("GeistMono") ||
        !metrics.headingFonts.length ||
        metrics.headingFonts.some((font) => !font.startsWith("Helvetica"))) {
      problems.push(`${label} @${width}px: expected Geist Mono body and Helvetica headings`);
    }
    if (width <= 1440) {
      await page.screenshot({ path: `${OUT}/${label}-${width}.png` });
    }
  }
}

await browser.close();
if (problems.length) {
  console.log(problems.join("\n"));
  process.exit(1);
}
console.log("admin: no horizontal overflow at 320–2560px");
