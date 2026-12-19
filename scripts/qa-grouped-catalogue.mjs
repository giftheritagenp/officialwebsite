#!/usr/bin/env node
/** Compare the rendered Collection/Occasions sections with Payload's *actual*
 * categories and product relationships. Works with the seeded demo catalogue
 * and with any subsequently added bundle sets or gifting occasions.
 *
 * Usage: BASE_URL=http://localhost:3000 npm run qa:grouped
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const failures = [];
function check(label, pass, detail = "") {
  console.log(`${pass ? "✓" : "✗"} ${label}${detail ? ` — ${detail}` : ""}`);
  if (!pass) failures.push(label);
}

async function allDocs(collection) {
  const docs = [];
  for (let page = 1; ; page += 1) {
    const url = new URL(`${BASE}/api/${collection}`);
    url.searchParams.set("depth", "1");
    url.searchParams.set("sort", "createdAt");
    url.searchParams.set("limit", "100");
    url.searchParams.set("page", String(page));
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${collection}: HTTP ${response.status}`);
    const body = await response.json();
    docs.push(...body.docs);
    if (!body.hasNextPage) return docs;
  }
}

const [collections, occasions, products] = await Promise.all([
  allDocs("product-collections"), allDocs("occasions"), allDocs("products"),
]);
const id = (ref) => ref == null ? null : String(typeof ref === "object" ? ref.id : ref);
const expectedGroups = (groups, kind) => groups.map((group) => ({
  title: group.title,
  slug: group.slug,
  id: String(group.id),
  description: group.description ?? "",
  slugs: [...new Set(products
    .filter((product) => kind === "collection"
      ? (product.collections ?? []).some((ref) => id(ref) === String(group.id))
      : id(product.occasion) === String(group.id))
    .map((product) => product.meta?.slug)
    .filter((slug) => typeof slug === "string" && slug && !slug.includes("/")))],
}));

const browser = await puppeteer.launch({
  args: chromium.args,
  executablePath: await chromium.executablePath(),
  headless: true,
});
const page = await browser.newPage();

for (const width of [320, 390, 768, 1440]) {
  await page.setViewport({ width, height: 960 });
  for (const [kind, route, source] of [
    ["collection", "/collection", collections],
    ["occasion", "/occasions", occasions],
  ]) {
    const expected = expectedGroups(source, kind);
    await page.goto(`${BASE}${route}`, { waitUntil: "networkidle2" });
    const actual = await page.evaluate(() => ({
      groups: [...document.querySelectorAll('main section[class*="groupSection"]')].map((section) => ({
        id: section.id,
        title: section.querySelector("h2")?.textContent.trim(),
        description: section.querySelector('p[class*="groupDescription"]')?.textContent.trim() ?? "",
        slugs: [...section.querySelectorAll('article[data-variant="grid"]')]
          .map((card) => card.querySelector('a[class*="name"]')?.getAttribute("href")?.split("/").pop()),
        empty: Boolean(section.querySelector('p[class*="groupEmpty"]')),
        cards: [...section.querySelectorAll('article[data-variant="grid"]')].map((card) => ({
          framed: card.dataset.framed === "true",
          padding: getComputedStyle(card).padding,
          infoPadding: getComputedStyle(card.querySelector('div[class*="info"]')).padding,
          photoHeight: card.querySelector('a[class*="media"]').getBoundingClientRect().height,
          titleFits: (() => {
            const name = card.querySelector('a[class*="name"]');
            return Boolean(name && name.scrollHeight <= name.clientHeight + 1 &&
              name.getBoundingClientRect().bottom <= card.getBoundingClientRect().bottom - 10);
          })(),
          price: card.querySelector('span[class*="price"]')?.textContent.trim(),
        })),
      })),
      nav: [...document.querySelectorAll('main nav[class*="chips"] a')].map((link) => ({
        title: link.textContent?.trim(),
        href: link.getAttribute("href"),
      })),
      pageCount: document.querySelector('main header[class*="head"] span[class*="count"]')?.textContent.trim(),
      overflow: document.documentElement.scrollWidth > innerWidth + 1,
    }));
    const expectedCount = new Set(expected.flatMap((group) => group.slugs)).size;
    check(`${route} sections follow backend order and membership at ${width}px`,
      JSON.stringify(actual.groups.map(({ id, title, description, slugs, empty }) =>
        ({ id, title, description, slugs, empty }))) ===
      JSON.stringify(expected.map((group) => ({
        id: `${kind}-${group.id}`, title: group.title, description: group.description,
        slugs: group.slugs, empty: group.slugs.length === 0,
      }))),
      actual.groups.map((group) => `${group.title}: ${group.slugs.length}`).join(", "));
    check(`${route} navigation and unique product count match backend at ${width}px`,
      actual.nav.length === expected.length + 1 &&
      actual.nav.slice(1).every((link, i) => link.title === expected[i].title &&
        link.href === `${route}?${kind === "collection" ? "category" : "occasion"}=${encodeURIComponent(expected[i].slug)}`) &&
      actual.pageCount?.startsWith(`${expectedCount} `) && !actual.overflow);
    check(`${route} keeps Shop card styling at ${width}px`, actual.groups.every((group) =>
      group.cards.every((card) => card.framed && card.padding === "10px" &&
        card.infoPadding === "14px 14px 18px" && card.titleFits &&
        card.photoHeight === (width < 600 ? 225 : 425) && /^Rs [\d,]+/.test(card.price ?? ""))));

    const focus = expected.find((group) => group.slugs.length > 0) ?? expected[0];
    if (focus) {
      const param = kind === "collection" ? "category" : "occasion";
      await page.click(`main nav a[href="${route}?${param}=${focus.slug}"]`);
      await page.waitForFunction((slug, query) => new URL(location.href).searchParams.get(query) === slug,
        {}, focus.slug, param);
      const selected = await page.evaluate(() => ({
        groups: [...document.querySelectorAll('main section[class*="groupSection"]')]
          .map((section) => ({
            title: section.querySelector("h2")?.textContent.trim(),
            slugs: [...section.querySelectorAll('article a[class*="name"]')]
              .map((link) => link.getAttribute("href")?.split("/").pop()),
          })),
        active: document.querySelector('main nav a[aria-current="page"]')?.textContent.trim(),
      }));
      check(`${route} focuses the selected backend group at ${width}px`,
        selected.groups.length === 1 && selected.groups[0].title === focus.title &&
        JSON.stringify(selected.groups[0].slugs) === JSON.stringify(focus.slugs) &&
        selected.active === focus.title);
    }
  }
}

await browser.close();
console.log(`\n${failures.length ? `✗ ${failures.length} grouped-catalogue check(s) failed` : "✓ Backend grouping, card styling and category navigation passed"}`);
process.exit(failures.length ? 1 : 0);
