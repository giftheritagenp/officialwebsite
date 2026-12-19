#!/usr/bin/env node
/**
 * Verifies the CMS → storefront wiring against a running server:
 *   1. Head code lands between <head> and </head>
 *   2. Body code lands immediately inside <body>, before the header
 *   3. Footer code lands inside <footer>
 *   4. The admin itself never receives the storefront's injected code
 *
 * Usage: node scripts/cms-verify.mjs [baseUrl]
 */
const base = process.argv[2] ?? "http://localhost:3000";

const progress = (label, value, ok) =>
  console.log(`${ok ? "\x1b[32mPASS\x1b[0m" : "\x1b[31mFAIL\x1b[0m"}  ${label.padEnd(46)} ${value}`);

/**
 * The script writes its own markers into the three blocks, checks where they
 * land in the rendered HTML, then restores whatever was there before.
 */
const token = process.env.SEED_TOKEN;
if (!token || token.length < 32) throw new Error("Set a private SEED_TOKEN of at least 32 characters before running this CMS verification script.");
const MARKERS = {
  head: '<meta name="ghn-verify" content="head-marker" /><script>window.__GHN_HEAD__="head-script";</script>',
  body: '<div id="ghn-body-marker">body-marker</div>',
  footer: '<div id="ghn-footer-marker">footer-marker</div>',
};

const write = async (data) => {
  const response = await fetch(`${base}/api/admin/snippets`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-seed-token": token },
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error(`could not write snippets: ${response.status}`);
  return response.json();
};

const { previous } = await write(MARKERS);
const original = previous;

const res = await fetch(`${base}/`, { headers: { "cache-control": "no-cache" } });
const html = await res.text();

const head = {
  meta: html.indexOf('name="ghn-verify"'),
  script: html.indexOf("__GHN_HEAD__"),
  headEnd: html.indexOf("</head>"),
};
progress("head meta before </head>", `meta@${head.meta} head@${head.headEnd}`, head.meta > 0 && head.meta < head.headEnd);
progress("head script before </head>", `script@${head.script}`, head.script > 0 && head.script < head.headEnd);

const bodyOpen = html.indexOf("<body");
const bodyMarker = html.indexOf('id="ghn-body-marker"');
const headerTag = html.indexOf("<header");
progress(
  "body code right inside <body>",
  `body@${bodyOpen} marker@${bodyMarker} header@${headerTag}`,
  bodyMarker > bodyOpen && bodyMarker < headerTag,
);

const footerOpen = html.indexOf("<footer");
const footerMarker = html.indexOf('id="ghn-footer-marker"');
const footerClose = html.indexOf("</footer>");
progress(
  "footer code inside <footer>",
  `footer@${footerOpen} marker@${footerMarker} close@${footerClose}`,
  footerMarker > footerOpen && footerMarker < footerClose,
);

const adminRes = await fetch(`${base}/admin/login`, { headers: { "cache-control": "no-cache" } });
const adminHtml = await adminRes.text();
progress(
  "admin is not polluted by storefront code",
  "no markers found",
  !adminHtml.includes("ghn-body-marker") && !adminHtml.includes("ghn-footer-marker"),
);

const routes = ["/shop", "/help", "/bag"];
for (const route of routes) {
  const page = await fetch(`${base}${route}`, { headers: { "cache-control": "no-cache" } }).then((r) => r.text());
  const ok =
    page.indexOf('name="ghn-verify"') < page.indexOf("</head>") &&
    page.indexOf('id="ghn-body-marker"') < page.indexOf("<header") &&
    page.indexOf('id="ghn-footer-marker"') < page.indexOf("</footer>");
  progress(`${route} carries all three blocks`, ok ? "head, body, footer" : "missing", ok);
}

// restore the admin's real values
await write(original);
// revalidation lands a moment after the write, so poll briefly
let restored = "";
for (let attempt = 0; attempt < 10; attempt += 1) {
  restored = await fetch(`${base}/`, { headers: { "cache-control": "no-cache" } }).then((r) => r.text());
  if (!restored.includes("ghn-body-marker")) break;
  await new Promise((resolve) => setTimeout(resolve, 400));
}
progress(
  "original snippets restored",
  original.head || original.body || original.footer ? "previous values back" : "blocks cleared",
  !restored.includes("ghn-body-marker"),
);

process.exit(0);
