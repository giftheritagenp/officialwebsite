#!/usr/bin/env node
/** Verify the actual Googlebot HTML, not just metadata config. This read-only
 * sweep covers discovery files, sitemap routes, filtered views, noindex utilities and 404s.
 * Run against a built local storefront: BASE_URL=http://localhost:3000 npm run qa:social-schema
 */
import { strict as assert } from "node:assert";

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
// Mirrors src/lib/site-url.ts: the canonical origin never carries `www.`.
const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://giftheritagenepal.com")
  .trim().replace(/\/+$/, "").replace(/^(https?:\/\/)www\./i, "$1");
let checks = 0;
const check = (condition, message) => { assert.ok(condition, message); checks += 1; };

function unescapeHtml(text = "") {
  return text.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|#39);/gi, (entity, code) => {
    const names = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
    if (code.startsWith("#x")) return String.fromCodePoint(parseInt(code.slice(2), 16));
    if (code.startsWith("#")) return String.fromCodePoint(Number(code.slice(1)));
    return names[code.toLowerCase()] ?? entity;
  });
}

function attributes(tag) {
  return Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, key, value]) => [key, unescapeHtml(value)]));
}

async function load(path) {
  const response = await fetch(`${BASE}${path}`, { headers: { "user-agent": "Googlebot" } });
  return {
    status: response.status,
    contentType: response.headers.get("content-type") ?? "",
    html: await response.text(),
  };
}

function parse(html) {
  const head = html.split("</head>")[0];
  const metas = [...head.matchAll(/<meta\b[^>]*>/g)].map(([tag]) => attributes(tag));
  const links = [...head.matchAll(/<link\b[^>]*>/g)].map(([tag]) => attributes(tag));
  const social = (property) => metas.filter((meta) => meta.property === property).map((meta) => meta.content);
  const named = (name) => metas.filter((meta) => meta.name === name).map((meta) => meta.content);
  const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  const graph = scripts.flatMap(([, script]) => {
    const parsed = JSON.parse(script);
    check(parsed["@context"] === "https://schema.org" && Array.isArray(parsed["@graph"]), "valid schema.org graph");
    return parsed["@graph"];
  });
  // Suspense streams a fallback inside <main> and the resolved cards in an
  // S:0 segment after </main>. Inspect both SSR segments (not RSC script data).
  const main = html.split("</head>")[1]?.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "") ?? "";
  const visible = unescapeHtml(main.replace(/<[^>]*>/g, " ").replace(/\s+/g, " "));
  const h1 = unescapeHtml(main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1].replace(/<[^>]*>/g, "") ?? "").trim();
  return { html, head, graph, scripts, social, named, links, main, visible, h1 };
}

const node = (graph, type) => graph.find((entry) => entry["@type"] === type);
const websiteTypes = ["WebPage", "CollectionPage", "AboutPage", "ContactPage"];
const absolute = (path) => new URL(path, SITE).href;
const imageChecks = new Map();
async function imageIsReachable(url) {
  if (!imageChecks.has(url)) {
    const parsed = new URL(url);
    imageChecks.set(url, parsed.origin === new URL(SITE).origin && fetch(`${BASE}${parsed.pathname}${parsed.search}`)
      .then((response) => response.ok && response.headers.get("content-type")?.startsWith("image/"))
      .catch(() => false));
  }
  return imageChecks.get(url);
}

function visibleLinks(main, pattern) {
  return [...new Set([...main.matchAll(/href="([^"]+)"/g)]
    .map(([, href]) => unescapeHtml(href))
    .filter((href) => pattern.test(href))
    .map((href) => absolute(href)))];
}

const [sitemapResponse, robotsResponse, llmsResponse] = await Promise.all([
  load("/sitemap.xml"), load("/robots.txt"), load("/llms.txt"),
]);
check(sitemapResponse.status === 200 && sitemapResponse.contentType.includes("xml"),
  "sitemap.xml is served as XML");
check(robotsResponse.status === 200 && robotsResponse.contentType.includes("text/plain") &&
  robotsResponse.html.includes(`Sitemap: ${absolute("/sitemap.xml")}`) &&
  robotsResponse.html.includes("Allow: /") && robotsResponse.html.includes("Disallow: /api/"),
  "robots.txt is plain text, allows public pages and points to the sitemap");
check(llmsResponse.status === 200 && llmsResponse.contentType.includes("text/plain") &&
  llmsResponse.html.startsWith("# Gift Heritage Nepal") &&
  llmsResponse.html.includes("Bhaktapur") && llmsResponse.html.includes("hand-poured candles"),
  "llms.txt is plain text and describes the official brand");
const llmsPaths = [
  "/", "/shop", "/collection", "/occasions", "/journal", "/about", "/help",
  "/contact", "/legal/privacy", "/legal/terms", "/sitemap.xml", "/robots.txt",
];
check(llmsPaths.every((path) => llmsResponse.html.includes(absolute(path))),
  "llms.txt links to the core public pages and discovery files");

const xml = sitemapResponse.html;
const sitemapPaths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map(([, url]) => new URL(unescapeHtml(url)).pathname);
check(sitemapPaths.length >= 20, "sitemap discovers public pages");
check(["/", "/shop", "/about", "/help", "/contact", "/legal/privacy", "/legal/terms"]
  .every((path) => sitemapPaths.includes(path)), "sitemap includes core public and legal pages");
const categoryLink = (html, route, key) =>
  unescapeHtml(html.match(new RegExp(`href="(${route}\\?${key}=[^"]+)"`))?.[1] ?? "");
const shop = await load("/shop");
const collection = await load("/collection");
const occasions = await load("/occasions");
const selectedRoutes = [
  categoryLink(shop.html, "/shop", "category"),
  categoryLink(collection.html, "/collection", "category"),
  categoryLink(occasions.html, "/occasions", "occasion"),
].filter(Boolean);
const utility = ["/bag", "/checkout", "/diag", "/admin-preview"];
const routes = [...new Set([
  ...sitemapPaths, "/collection", "/occasions", "/shop", "/journal",
  ...selectedRoutes, "/shop?filter=new", "/shop?filter=gift", "/shop?drop=old-release",
  "/shop?filter=new&drop=old-release", "/shop?category=unlisted-category", ...utility,
])];

for (const route of routes) {
  const { status, html } = await load(route);
  check(status === 200, `${route} returns 200 (got ${status})`);
  const page = parse(html);
  const { social, named, graph, links, main, visible, h1 } = page;
  const label = `${route}:`;
  const title = unescapeHtml(page.head.match(/<title>([^<]*)<\/title>/)?.[1] ?? "");
  check(Boolean(title && h1 && named("description")[0]), `${label} has a title, H1 and description`);
  const canonical = links.filter((link) => link.rel === "canonical").map((link) => link.href);
  check(canonical.length === 1 && canonical[0].startsWith("http"), `${label} has one absolute canonical`);
  check(named("robots").length === 1 &&
    named("robots")[0].split(",")[0].trim() === (utility.includes(route) ? "noindex" : "index"),
    `${label} has a single appropriate robots tag`);
  for (const property of ["og:title", "og:description", "og:url", "og:type", "og:site_name", "og:locale", "og:image", "og:image:alt"]) {
    check(social(property).length === 1 && Boolean(social(property)[0]), `${label} one ${property}`);
  }
  check(social("og:site_name")[0] === "Gift Heritage Nepal" && social("og:locale")[0] === "en_GB", `${label} branded OG locale`);
  check(social("og:type")[0] === (route.startsWith("/journal/") ? "article" : "website"), `${label} appropriate OG type`);
  check(new URL(social("og:url")[0]).origin === new URL(SITE).origin, `${label} OG URL uses public origin`);
  check(await imageIsReachable(social("og:image")[0]), `${label} social image is a reachable image`);
  for (const property of ["title", "description", "image", "image:alt"]) {
    check(named(`twitter:${property}`).length === 1 && named(`twitter:${property}`)[0] === social(`og:${property}`)[0],
      `${label} Twitter ${property} matches OG`);
  }
  check(named("twitter:card")[0] === "summary_large_image", `${label} large social card`);

  if (utility.includes(route)) {
    check(graph.length === 0, `${label} private/noindex utility has no rich-result markup`);
    console.log(`✓ ${route} (noindex, social preview)`);
    continue;
  }

  check(page.scripts.length === 1, `${label} has exactly one JSON-LD graph in initial HTML`);
  const webPage = graph.find((entry) => websiteTypes.includes(entry["@type"]));
  check(Boolean(webPage), `${label} has a page-type node`);
  check(webPage.url === new URL(social("og:url")[0]).href, `${label} page schema URL matches shared view`);
  check(visible.includes(webPage.name), `${label} page schema name appears in visible content`);
  if (webPage.description) check(visible.includes(webPage.description), `${label} schema description is visible`);
  check(graph.every((entry) => entry["@id"] && !entry["@id"].includes("localhost")), `${label} stable public schema IDs`);

  const breadcrumb = node(graph, "BreadcrumbList");
  if (route === "/") {
    const store = node(graph, "OnlineStore");
    const website = node(graph, "WebSite");
    check(store?.name === "Gift Heritage Nepal" && website?.publisher?.["@id"] === store["@id"],
      "homepage identifies the real online store and website");
    check(await imageIsReachable(store.logo), "organization logo is a stable public image");
    check(!breadcrumb, "homepage needs no breadcrumb trail");
  } else {
    check(Boolean(breadcrumb) && breadcrumb.itemListElement.length >= 2, `${label} ordered breadcrumb trail`);
    breadcrumb.itemListElement.forEach((crumb, index) => {
      check(crumb.position === index + 1 && Boolean(crumb.name && crumb.item), `${label} breadcrumb ${index + 1} is complete`);
    });
    check(breadcrumb.itemListElement[0].item === absolute("/"), `${label} breadcrumb starts at Home`);
    check(breadcrumb.itemListElement.at(-1).item === webPage.url, `${label} breadcrumb ends at page`);
  }

  const isProduct = route.startsWith("/shop/");
  const isPost = route.startsWith("/journal/");
  check(Boolean(node(graph, "Product")) === isProduct && Boolean(node(graph, "BlogPosting")) === isPost,
    `${label} product/article markup appears only on detail pages`);
  if (isProduct) {
    const product = node(graph, "Product");
    check(product.name === h1 && visible.includes(product.description), `${label} Product matches visible name and story`);
    check(product.url === webPage.url && webPage.mainEntity?.["@id"] === product["@id"], `${label} product links to page`);
    check(!product.aggregateRating && !product.review && !product.offers?.availability, `${label} no invented reviews/stock`);
    if (product.offers) {
      check(product.offers.priceCurrency === "NPR" && product.offers.price > 0, `${label} valid rupee offer`);
      const visiblePrice = `Rs ${product.offers.price.toLocaleString("en-IN")}`;
      check(visible.includes(visiblePrice), `${label} offer price ${visiblePrice} appears on page`);
    }
    if (product.image) {
      for (const image of product.image) check(await imageIsReachable(image), `${label} product photo is accessible`);
    }
  } else if (isPost) {
    const article = node(graph, "BlogPosting");
    check(article.headline === h1 && visible.includes(article.description), `${label} article matches visible headline and excerpt`);
    check(article.url === webPage.url && webPage.mainEntity?.["@id"] === article["@id"], `${label} article links to page`);
    check(article.datePublished && !Number.isNaN(Date.parse(article.datePublished)), `${label} real ISO publication date`);
    const visibleDate = new Date(article.datePublished).toLocaleDateString("en-GB", {
      day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
    });
    check(visible.includes(visibleDate), `${label} publication date matches displayed date`);
    check(social("article:published_time")[0] === article.datePublished, `${label} OG article date matches schema`);
    if (article.image) for (const image of article.image) check(await imageIsReachable(image), `${label} article hero is accessible`);
  } else {
    const listing = node(graph, "ItemList");
    if (listing) {
      check(listing.numberOfItems === listing.itemListElement.length, `${label} exact list count`);
      const pattern = route.startsWith("/journal") ? /^\/journal\/[^/]+$/
        : route.startsWith("/collection?") || route.startsWith("/occasions?") || route.startsWith("/collections/") || route.startsWith("/shop")
          ? /^\/shop\/[^/]+$/
          : route.startsWith("/collection") ? /^\/collection\?category=/
          : /^\/occasions\?occasion=/;
      const onPage = visibleLinks(main, pattern);
      const inSchema = listing.itemListElement.map((item, index) => {
        check(item.position === index + 1 && Boolean(item.name && item.url), `${label} item ${index + 1} is named and ordered`);
        return item.url;
      });
      check(onPage.length === inSchema.length && onPage.every((url) => inSchema.includes(url)),
        `${label} ItemList links match the rendered cards/sections`);
    }
  }
  console.log(`✓ ${route} (${graph.map((entry) => entry["@type"]).join(", ")})`);
}

for (const route of ["/does-not-exist", "/journal/unpublished-example", "/collections/unlisted-example"]) {
  const { status, html } = await load(route);
  const page = parse(html);
  check(status === 404 && page.graph.length === 0, `${route} is a genuine 404 without rich markup`);
  check(page.named("robots").length === 1 && page.named("robots")[0] === "noindex", `${route} has one noindex tag`);
  check(!page.social("og:url").includes(SITE), `${route} does not claim the homepage OG URL`);
}
const redirect = await fetch(`${BASE}/collections`, { redirect: "manual" });
check([307, 308].includes(redirect.status) && redirect.headers.get("location")?.endsWith("/collection"),
  "plural /collections is a redirect, not a competing indexed page");
console.log(`\n${checks} Open Graph, Twitter, schema and rendered-content checks passed on ${routes.length} public routes.`);
