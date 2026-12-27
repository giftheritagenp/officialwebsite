#!/usr/bin/env node
/** Actual dashboard forms + authenticated CMS save -> rendered SEO smoke test.
 * Run only against a seeded LOCAL dev server using the same DATABASE_URI:
 *   LD_LIBRARY_PATH=/tmp/al2023/lib BASE_URL=http://localhost:3102 npm run qa:seo
 * Creates a throwaway admin account, restores the original SEO values in
 * finally, deletes its temporary blog post and removes the QA account.
 */
import { createClient } from "@libsql/client";
import chromium from "@sparticuz/chromium";
import { pbkdf2Sync, randomBytes } from "node:crypto";
import puppeteer from "puppeteer-core";

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
// Mirrors src/lib/site-url.ts: the canonical origin never carries `www.`.
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://giftheritagenepal.com")
  .trim().replace(/\/+$/, "").replace(/^(https?:\/\/)www\./i, "$1");
if (!["localhost", "127.0.0.1"].includes(new URL(BASE).hostname)) {
  throw new Error("SEO mutation QA must run against a localhost server, not production or a shared preview.");
}
const db = createClient({ url: process.env.DATABASE_URI ?? "file:./payload.db" });
const suffix = randomBytes(5).toString("hex");
const email = `seo-qa-${suffix}@example.test`;
const password = randomBytes(28).toString("hex");
let userId;
let token;
let browser;
let testPostId;
let testProductId;
const restore = [];
const EMPTY_SEO = {
  metaTitle: null, metaDescription: null, excerpt: null, metaKeywords: null,
  canonicalUrl: null, featuredImage: null, noIndex: false, noFollow: false,
  socialTitle: null, socialDescription: null,
};
let passed = 0;
const check = (label, okay) => {
  console.log(`${okay ? "✓" : "✗"} ${label}`);
  if (!okay) throw new Error(label);
  passed += 1;
};

const api = async (method, path, data) => {
  const response = await fetch(`${BASE}/api/${path}`, {
    method,
    headers: {
      Authorization: `JWT ${token}`,
      ...(data ? { "content-type": "application/json" } : {}),
    },
    ...(data ? { body: JSON.stringify(data) } : {}),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`${method} /api/${path}: ${response.status} ${JSON.stringify(body).slice(0, 400)}`);
  return body;
};
const html = async (path) => {
  const response = await fetch(`${BASE}${path}`, {
    headers: { "user-agent": "Googlebot", "cache-control": "no-cache" },
  });
  return { status: response.status, body: await response.text() };
};
const head = async (path) => {
  const response = await html(path);
  check(`${path} loads`, response.status === 200);
  return response.body.split("</head>")[0];
};
const meta = (header, attribute, value, content) =>
  header.includes(`<meta ${attribute}="${value}" content="${content}"`);
const schema = (body, type) => {
  const match = body.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  return match ? JSON.parse(match[1])["@graph"].find((node) => node["@type"] === type) : undefined;
};

async function checkForm(page, label, path, shouldHaveSeo) {
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle2", timeout: 60000 });
  const form = await page.evaluate(() => ({
    names: [...document.querySelectorAll("main input[name], main textarea[name]")].map((el) => el.name),
    text: document.querySelector("main")?.innerText ?? "",
  }));
  const fields = [
    "meta.metaTitle", "meta.metaDescription", "meta.excerpt", "meta.metaKeywords",
    "meta.canonicalUrl", "meta.noIndex", "meta.noFollow", "meta.socialTitle", "meta.socialDescription",
  ];
  check(`${label} dashboard ${shouldHaveSeo ? "has all SEO inputs" : "has no page SEO inputs"}`,
    shouldHaveSeo ? fields.every((name) => form.names.includes(name)) && form.text.includes("Featured Image")
      : fields.every((name) => !form.names.includes(name)) && !form.text.includes("Featured Image"));
}

try {
  // Test-only login. The real admin account and its password are untouched.
  const salt = randomBytes(32).toString("hex");
  const hash = `pbkdf2-sha256-100k-v1:${pbkdf2Sync(password, salt, 100000, 32, "sha256").toString("hex")}`;
  const created = await db.execute({
    sql: "INSERT INTO users (name, role, email, salt, hash) VALUES (?, 'admin', ?, ?, ?) RETURNING id",
    args: ["Temporary SEO QA", email, salt, hash],
  });
  userId = created.rows[0].id;
  const login = await fetch(`${BASE}/api/users/login`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  token = (await login.json()).token;
  check("temporary QA admin authenticates", login.ok && Boolean(token));

  const product = (await api("GET", "products?limit=1&depth=0")).docs[0];
  const article = (await api("GET", "blog-posts?limit=1&depth=0")).docs[0];
  const collectionCategory = (await api("GET", "product-collections?limit=1&depth=0")).docs[0];
  const occasionCategory = (await api("GET", "occasions?limit=1&depth=0")).docs[0];
  const images = (await api("GET", "media?limit=100&depth=0")).docs.filter((item) => item.mimeType?.startsWith("image/"));
  check("seeded product, journal post, categories and upload exist",
    Boolean(product && article && collectionCategory && occasionCategory && images.length));
  const image = images.find((item) => item.id !== article.meta?.featuredImage && item.id !== product.meta?.featuredImage) ?? images[0];
  const robots = await html("/robots.txt");
  check("crawlers can fetch uploaded featured images but not the general API",
    robots.body.includes("Allow: /api/media/file/") && robots.body.includes("Disallow: /api/"));
  check("the chosen featured image is publicly served", (await fetch(`${BASE}${image.url}`)).ok);

  browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
  const page = await browser.newPage();
  await page.setCookie({ name: "payload-token", value: token, url: BASE, httpOnly: true, sameSite: "Lax" });
  await checkForm(page, "product", `/admin/collections/products/${product.id}`, true);
  await checkForm(page, "blog post", `/admin/collections/blog-posts/${article.id}`, true);
  await checkForm(page, "Collection parent", "/admin/globals/collection-page", true);
  await checkForm(page, "Occasions parent", "/admin/globals/occasions-page", true);
  await checkForm(page, "collection CATEGORY", `/admin/collections/product-collections/${collectionCategory.id}`, false);
  await checkForm(page, "occasion CATEGORY", `/admin/collections/occasions/${occasionCategory.id}`, false);

  const targets = [
    { type: "global", apiPath: "globals/collection-page?depth=0", savePath: "globals/collection-page", path: "/collection", name: "Collection parent" },
    { type: "global", apiPath: "globals/occasions-page?depth=0", savePath: "globals/occasions-page", path: "/occasions", name: "Occasions parent" },
    { type: "product", apiPath: `products/${product.id}?depth=0`, savePath: `products/${product.id}`, path: `/shop/${product.meta.slug}`, name: "Product" },
    { type: "post", apiPath: `blog-posts/${article.id}?depth=0`, savePath: `blog-posts/${article.id}`, path: `/journal/${article.slug}`, name: "Journal post" },
  ];
  // Snapshot BEFORE clicking Save in the real admin form. Empty Payload globals
  // have no row and no `meta` property; a REST POST {} would not clear edits.
  for (const target of targets) {
    target.original = await api("GET", target.apiPath);
    if (target.type === "global") {
      target.table = target.path === "/collection" ? "collection_page" : "occasions_page";
      target.initialIds = new Set((await db.execute(`SELECT id FROM ${target.table}`)).rows.map((row) => String(row.id)));
    }
    restore.push(target);
  }

  await page.goto(`${BASE}/admin/globals/collection-page`, { waitUntil: "networkidle2" });
  const uiTitle = `Saved through the dashboard ${suffix}`;
  await page.type('input[name="meta.metaTitle"]', uiTitle);
  await page.waitForFunction(() => [...document.querySelectorAll("button")]
    .some((button) => button.textContent?.trim() === "Save" && !button.disabled));
  await page.evaluate(() => [...document.querySelectorAll("button")]
    .find((button) => button.textContent?.trim() === "Save")?.click());
  await page.waitForFunction(async (title) => {
    const response = await fetch("/api/globals/collection-page");
    return (await response.json()).meta?.metaTitle === title;
  }, { polling: 250, timeout: 20000 }, uiTitle);
  check("Collection dashboard Save button updates the actual public SEO title",
    (await head("/collection")).includes(`<title>${uiTitle}</title>`));

  for (const [index, target] of targets.entries()) {
    const fixture = {
      ...target.original.meta,
      metaTitle: `SEO QA ${target.name} ${suffix}`,
      metaDescription: `Search summary for ${target.name} ${suffix}.`,
      excerpt: `Visible excerpt for ${target.name} ${suffix}.`,
      metaKeywords: `qa-${suffix}, ${target.type}, SEO`,
      canonicalUrl: `https://example.test/seo/${target.type}-${index}`,
      featuredImage: image.id,
      noIndex: true,
      noFollow: true,
      socialTitle: `Social headline for ${target.name} ${suffix}`,
      socialDescription: `Shared preview for ${target.name} ${suffix}.`,
    };
    await api(target.type === "global" ? "POST" : "PATCH", target.savePath, { meta: fixture });
    const rendered = await html(target.path);
    check(`${target.name} storefront loads after save`, rendered.status === 200);
    const header = rendered.body.split("</head>")[0];
    check(`${target.name} Meta Title`, header.includes(`<title>${fixture.metaTitle}</title>`));
    check(`${target.name} Meta Description`, meta(header, "name", "description", fixture.metaDescription));
    check(`${target.name} Meta Keywords`, meta(header, "name", "keywords", `qa-${suffix},${target.type},SEO`));
    check(`${target.name} Canonical URL`, header.includes(`<link rel="canonical" href="${fixture.canonicalUrl}"`));
    check(`${target.name} Featured Image / OG and Twitter`,
      meta(header, "property", "og:image", `${SITE_URL}${image.url}`) &&
      meta(header, "name", "twitter:image", `${SITE_URL}${image.url}`));
    check(`${target.name} robots`, meta(header, "name", "robots", "noindex, nofollow"));
    check(`${target.name} social overrides`,
      meta(header, "property", "og:title", fixture.socialTitle) &&
      meta(header, "name", "twitter:description", fixture.socialDescription));
    const entity = schema(rendered.body, target.type === "product" ? "Product"
      : target.type === "post" ? "BlogPosting" : "CollectionPage");
    check(`${target.name} emits its real page type despite noindex/external canonical`,
      Boolean(entity) && entity.url === `${SITE_URL}${target.path}`);
    if (target.type === "post") {
      check("journal structured publication date agrees with OG article date",
        entity.datePublished && meta(header, "property", "article:published_time", entity.datePublished));
    }
    check(`${target.name} Excerpt is visible on page`, rendered.body.includes(`>${fixture.excerpt}</p>`));
    const sitemap = (await html("/sitemap.xml")).body;
    check(`${target.name} noindex/external canonical excluded from sitemap`,
      !sitemap.includes(`${SITE_URL}${target.path}</loc>`));
  }

  for (const { category, path } of [
    { category: collectionCategory, path: `/collection?category=${encodeURIComponent(collectionCategory.slug)}` },
    { category: occasionCategory, path: `/occasions?occasion=${encodeURIComponent(occasionCategory.slug)}` },
  ]) {
    const selected = await html(path);
    check(`${path} renders a CMS-defined category, not the flat Shop listing`,
      selected.status === 200 && schema(selected.body, "CollectionPage")?.name === category.title);
    const hasProducts = Boolean(schema(selected.body, "ItemList")?.numberOfItems);
    check(`${path} is canonical to itself only when it has products`,
      selected.body.includes(`<link rel="canonical" href="${SITE_URL}${path}"`) === hasProducts);
    check(`${path} shares the selected view without reusing an unrelated parent photo`,
      meta(selected.body.split("</head>")[0], "property", "og:url", `${SITE_URL}${path}`) &&
      meta(selected.body.split("</head>")[0], "property", "og:image", `${SITE_URL}/images/og-default.png`));
  }

  // Blank optional inputs must recover sensible, URL-specific defaults rather
  // than leaking the inherited homepage tags or leaving a blank share image.
  const editedParent = await api("GET", "globals/collection-page?depth=0");
  await api("POST", "globals/collection-page", { meta: {
    ...editedParent.meta,
    metaDescription: null, metaKeywords: null, canonicalUrl: null, featuredImage: null,
    socialTitle: null, socialDescription: null, noIndex: false, noFollow: false,
  } });
  const fallbackHead = await head("/collection");
  check("excerpt supplies the meta/social description when descriptions are blank",
    meta(fallbackHead, "name", "description", `Visible excerpt for Collection parent ${suffix}.`) &&
    meta(fallbackHead, "property", "og:description", `Visible excerpt for Collection parent ${suffix}.`));
  check("canonical defaults to the public parent URL without filters",
    fallbackHead.includes(`<link rel="canonical" href="${SITE_URL}/collection"`));
  check("empty featured image falls back to the branded preview image",
    meta(fallbackHead, "property", "og:image", `${SITE_URL}/images/og-default.png`));
  check("blank keywords and social title do not inherit homepage SEO",
    !fallbackHead.includes('<meta name="keywords"') &&
    meta(fallbackHead, "property", "og:title", `SEO QA Collection parent ${suffix}`));
  check("clearing noindex restores the parent sitemap entry",
    (await html("/sitemap.xml")).body.includes(`${SITE_URL}/collection</loc>`));

  const invalid = await fetch(`${BASE}/api/globals/collection-page`, {
    method: "POST",
    headers: { Authorization: `JWT ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ meta: { canonicalUrl: "javascript:alert(1)" } }),
  });
  check("non-http canonical URL is rejected by the dashboard API", invalid.status === 400);

  // A product not in the checked-in Shop catalogue still gets an SEO-capable
  // product detail page and a sitemap entry, not a 404 or inherited site tags.
  const productSlug = `seo-qa-piece-${suffix}`;
  const createdProduct = await api("POST", "products", {
    title: `QA catalogue piece ${suffix}`, sku: `SEO-QA-${suffix}`,
    meta: {
      slug: productSlug, metaTitle: `New product SEO ${suffix}`,
      metaDescription: `New product summary ${suffix}`,
      excerpt: `New product excerpt ${suffix}`, featuredImage: image.id,
    },
    pricing: { price: 1234, stock: 1 },
  });
  testProductId = createdProduct.doc.id;
  const newProduct = await html(`/shop/${productSlug}`);
  check("new CMS-only product page uses its individual SEO values",
    newProduct.status === 200 && newProduct.body.includes(`<title>New product SEO ${suffix}</title>`) &&
    newProduct.body.includes(`>New product excerpt ${suffix}</p>`) &&
    newProduct.body.includes(`${SITE_URL}${image.url}`));
  check("new CMS-only product appears in the sitemap", (await html("/sitemap.xml")).body.includes(`/shop/${productSlug}</loc>`));
  const productSchema = schema(newProduct.body, "Product");
  check("new CMS-only product has its real SKU and NPR Offer price, not its social title",
    productSchema?.name === createdProduct.doc.title && productSchema.sku === createdProduct.doc.sku &&
    productSchema.offers?.price === 1234 && productSchema.offers?.priceCurrency === "NPR" &&
    !productSchema.offers?.availability);
  check("featured social image does not become a fabricated product photo",
    !productSchema.image && meta(newProduct.body.split("</head>")[0], "property", "og:image", `${SITE_URL}${image.url}`));

  // Prove JSON-LD is safe even when an editor supplies an HTML-looking title.
  const unsafeTitle = `QA </script><script>alert(1)</script> ${suffix}`;
  await api("PATCH", `products/${testProductId}`, { title: unsafeTitle });
  const escaped = (await html(`/shop/${productSlug}`)).body;
  check("CMS product name is JSON-LD escaped, never an executable script tag",
    schema(escaped, "Product")?.name === unsafeTitle &&
    escaped.includes("\\u003c/script>") && !escaped.includes("</script><script>alert(1)</script>"));
  await api("PATCH", `products/${testProductId}`, { pricing: { price: 0 } });
  const zeroPrice = (await html(`/shop/${productSlug}`)).body;
  check("a zero-priced CMS item has no invalid merchant Offer",
    zeroPrice.includes("Rs 0") && !schema(zeroPrice, "Product")?.offers);

  // Newly authored posts also get a real route, card and social metadata.
  const slug = `seo-qa-${suffix}`;
  const createdPost = await api("POST", "blog-posts", {
    title: `QA editorial note ${suffix}`,
    slug, status: "published", publishedAt: new Date().toISOString(),
    category: "Editorial", readTime: "2 min",
    body: {
      root: { type: "root", format: "", indent: 0, version: 1, direction: null,
        children: [{ type: "paragraph", format: "", indent: 0, version: 1, direction: null,
          children: [{ type: "text", version: 1, detail: 0, format: 0, mode: "normal", style: "", text: `Body of ${slug}` }] }] },
    },
    meta: {
      metaTitle: `New post SEO ${suffix}`, metaDescription: `New post summary ${suffix}`,
      excerpt: `New post excerpt ${suffix}`, featuredImage: image.id,
    },
  });
  testPostId = createdPost.doc.id;
  const newPage = await html(`/journal/${slug}`);
  check("new blog-post record has a public article page and body",
    newPage.status === 200 && newPage.body.includes(`Body of ${slug}`) && newPage.body.includes(`New post SEO ${suffix}`));
  const postSchema = schema(newPage.body, "BlogPosting");
  check("new CMS article marks its visible headline, published date and featured hero",
    postSchema?.headline === createdPost.doc.title && postSchema.datePublished &&
    postSchema.image?.[0] === `${SITE_URL}${image.url}` &&
    meta(newPage.body.split("</head>")[0], "property", "og:type", "article") &&
    meta(newPage.body.split("</head>")[0], "property", "article:published_time", postSchema.datePublished));
  check("new blog-post record appears in journal cards", (await html("/journal")).body.includes(`/journal/${slug}`));
  check("new blog-post record appears in the homepage's editorial cards", (await html("/")).body.includes(`/journal/${slug}`));
  check("new blog-post record appears in the sitemap", (await html("/sitemap.xml")).body.includes(`/journal/${slug}</loc>`));
  await api("PATCH", `blog-posts/${testPostId}`, {
    body: null, meta: { ...createdPost.doc.meta, excerpt: null, metaDescription: null },
  });
  const summaryFallback = (await html(`/journal/${slug}`)).body;
  const summary = `Read ${createdPost.doc.title} in the Gift Heritage Nepal journal.`;
  check("an otherwise empty CMS article has a visible and social/schema summary",
    summaryFallback.includes(summary) &&
    meta(summaryFallback.split("</head>")[0], "property", "og:description", summary) &&
    schema(summaryFallback, "BlogPosting")?.description === summary);
  await api("PATCH", `blog-posts/${testPostId}`, { status: "draft" });
  const unpublished = await html(`/journal/${slug}`);
  check("unpublishing a CMS-only post removes its route, schema and sitemap entry",
    unpublished.status === 404 && !schema(unpublished.body, "BlogPosting") &&
    !(await html("/sitemap.xml")).body.includes(`/journal/${slug}</loc>`));

  console.log(`\n${passed} SEO dashboard, save, storefront and sitemap checks passed.`);
} finally {
  for (const target of restore.reverse()) {
    try {
      const method = target.type === "global" ? "POST" : "PATCH";
      await api(method, target.savePath, {
        meta: target.type === "global" ? { ...EMPTY_SEO, ...target.original.meta } : target.original.meta,
      });
      if (target.type === "global") {
        // Remove the row if Payload created the global only for this test.
        for (const row of (await db.execute(`SELECT id FROM ${target.table}`)).rows) {
          if (!target.initialIds.has(String(row.id))) {
            await db.execute({ sql: `DELETE FROM ${target.table} WHERE id = ?`, args: [row.id] });
          }
        }
      }
    } catch (error) {
      console.error(`Could not restore /api/${target.savePath}:`, error);
      process.exitCode = 1;
    }
  }
  if (testPostId) {
    try { await api("DELETE", `blog-posts/${testPostId}`); }
    catch (error) { console.error("Could not remove temporary blog post:", error); process.exitCode = 1; }
  }
  if (testProductId) {
    try { await api("DELETE", `products/${testProductId}`); }
    catch (error) { console.error("Could not remove temporary product:", error); process.exitCode = 1; }
  }
  if (browser) await browser.close();
  if (userId) {
    await db.execute({ sql: "DELETE FROM users_sessions WHERE _parent_id = ?", args: [userId] });
    await db.execute({ sql: "DELETE FROM users WHERE id = ?", args: [userId] });
  }
  db.close();
}
