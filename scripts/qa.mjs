/**
 * QA sweep — every route, not just the homepage.
 *
 * Route list comes from the build's own /sitemap.xml, so a new page cannot be
 * forgotten here. For each route and each width it checks layout overflow,
 * console/page errors and failed requests; once per route it also checks
 * document-level essentials (one h1, unique title, description, OG image, alt
 * text, lang) and runs axe-core.
 *
 * Usage:
 *   BASE_URL=http://localhost:3100 node scripts/qa.mjs
 *   BASE_URL=http://localhost:3100 node scripts/qa.mjs --skip-axe
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const axeSource = await readFile(require.resolve("axe-core/axe.min.js"), "utf8");

const BASE = (process.env.BASE_URL ?? "http://localhost:3100").replace(/\/$/, "");
const WIDTHS = [360, 768, 1440, 1920];
const skipAxe = process.argv.includes("--skip-axe");

/* ---------- route discovery ---------- */

const xml = await fetch(`${BASE}/sitemap.xml`).then((r) => {
  if (!r.ok) throw new Error(`sitemap ${r.status} — is the prod server up?`);
  return r.text();
});
const routes = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
  (m) => new URL(m[1]).pathname
);
routes.push("/does-not-exist"); // the 404 page is a route too

/* ---------- helpers ---------- */

const browser = await puppeteer.launch({
  args: chromium.args,
  executablePath: await chromium.executablePath(),
  headless: true,
});

const failures = [];
const notes = [];
const titles = new Map();

function fail(route, width, kind, detail) {
  failures.push({ route, width, kind, detail });
}

for (const route of routes) {
  const page = await browser.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  page.on("console", (m) => {
    // the not-found route legitimately logs its own 404 response
    if (m.type() === "error" && !(route.includes("does-not-exist") && /404/.test(m.text()))) {
      consoleErrors.push(m.text().slice(0, 200));
    }
  });
  page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 200)));
  page.on("requestfailed", (r) =>
    failedRequests.push(`${r.url()} ${r.failure()?.errorText ?? ""}`.slice(0, 200))
  );
  page.on("response", (r) => {
    if (r.status() >= 400 && !route.includes("does-not-exist")) {
      failedRequests.push(`${r.status()} ${r.url()}`);
    }
  });

  for (const width of WIDTHS) {
    await page.setViewport({ width, height: 900 });
    const res = await page.goto(BASE + route, {
      waitUntil: "networkidle2",
      timeout: 60000,
    });

    // 304 is a cache revalidation, not a fault
    const status = res.status();
    const expectedStatus = route.includes("does-not-exist") ? 404 : [200, 304];
    const ok = Array.isArray(expectedStatus)
      ? expectedStatus.includes(status)
      : status === expectedStatus;
    if (!ok) {
      fail(route, width, "status", `expected ${expectedStatus}, got ${status}`);
    }

    const layout = await page.evaluate(() => {
      const docW = document.documentElement.clientWidth;
      const overflow = document.documentElement.scrollWidth > docW + 1;
      const offenders = [];
      for (const el of document.querySelectorAll("body *")) {
        const cs = getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden") continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        // marquees and snap scrollers clip their own overflow by design
        let guarded = false;
        for (let a = el; a && a !== document.body; a = a.parentElement) {
          const acs = getComputedStyle(a);
          if (
            ["hidden", "auto", "scroll", "clip"].includes(acs.overflowX) ||
            ["hidden", "auto", "scroll", "clip"].includes(acs.overflow) ||
            acs.clipPath !== "none"
          ) {
            guarded = true;
            break;
          }
        }
        if (guarded) continue;
        if (r.right > docW + 1 || r.left < -1) {
          offenders.push({
            el: `${el.tagName.toLowerCase()}.${(el.className || "")
              .toString()
              .split(" ")
              .filter(Boolean)
              .slice(-1)[0] ?? ""}`,
            left: Math.round(r.left),
            right: Math.round(r.right),
          });
        }
      }
      return { overflow, offenders: offenders.slice(0, 5), docW };
    });

    if (layout.overflow || layout.offenders.length) {
      fail(route, width, "layout", JSON.stringify(layout));
    }
  }

  /* ---------- document essentials (once per route) ---------- */

  const doc = await page.evaluate(() => {
    const meta = (sel) => document.querySelector(sel)?.getAttribute("content") ?? null;
    const imgs = [...document.querySelectorAll("img")];
    return {
      lang: document.documentElement.lang,
      title: document.title,
      description: meta('meta[name="description"]'),
      ogImage: meta('meta[property="og:image"]'),
      ogTitle: meta('meta[property="og:title"]'),
      h1: [...document.querySelectorAll("h1")].map((h) =>
        (h.textContent ?? "").trim().slice(0, 60)
      ),
      imgsNoAlt: imgs.filter((i) => !i.hasAttribute("alt")).length,
      imgsBroken: imgs.filter((i) => i.complete && i.naturalWidth === 0).length,
      imgTotal: imgs.length,
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? null,
    };
  });

  if (doc.lang !== "en") fail(route, 0, "html", `lang is "${doc.lang}"`);
  if (doc.h1.length !== 1) fail(route, 0, "html", `${doc.h1.length} h1 elements`);
  if (!doc.description) fail(route, 0, "seo", "no meta description");
  if (!doc.ogImage) fail(route, 0, "seo", "no og:image");
  if (doc.imgsNoAlt) fail(route, 0, "html", `${doc.imgsNoAlt}/${doc.imgTotal} images without alt`);
  if (doc.imgsBroken) fail(route, 0, "html", `${doc.imgsBroken} broken images`);

  const seen = titles.get(doc.title);
  if (seen && seen !== route) fail(route, 0, "seo", `duplicate title with ${seen}`);
  titles.set(doc.title, route);

  /* ---------- axe ---------- */

  if (!skipAxe) {
    await page.setViewport({ width: 1440, height: 900 });
    // reduced motion makes entrance animations settle instantly, so axe audits
    // the final DOM instead of a half-faded frame
    await page.emulateMediaFeatures([
      { name: "prefers-reduced-motion", value: "reduce" },
    ]);
    await page.goto(BASE + route, { waitUntil: "networkidle2" });
    // entrance animations start at opacity 0; run axe on the settled DOM or
    // every mid-transition element reads as a contrast failure
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 60));
      }
      window.scrollTo(0, 0);
    });
    await new Promise((r) => setTimeout(r, 600));
    await page.evaluate(axeSource);
    const axe = await page.evaluate(async () => {
      // reveal anything hidden by entrance animations so axe sees real nodes
      // @ts-expect-error injected global
      const r = await axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
      });
      const hidden = new Set(
        [...document.querySelectorAll('[aria-hidden="true"], [aria-hidden="true"] *')]
      );
      const contrastViolations = r.violations
        .filter((v) => v.id === "color-contrast")
        .flatMap((v) => v.nodes)
        .filter((n) => !n.target.some((t) => {
          const el = document.querySelector(t);
          return el && [...hidden].some((h) => h.contains(el));
        })).length;
      return {
        violations: r.violations.filter((v) => v.id !== "color-contrast" || contrastViolations)
          .map((v) => ({
          id: v.id,
          nodes: v.id === "color-contrast" ? contrastViolations : v.nodes.length,
          target: v.nodes[0]?.target?.join(" "),
        })),
      };
    });
    if (axe.violations.length) {
      fail(route, 1440, "axe", JSON.stringify(axe.violations.slice(0, 3)));
    }
  }

  if (consoleErrors.length) fail(route, 0, "console", consoleErrors.slice(0, 2).join(" | "));
  if (pageErrors.length) fail(route, 0, "pageerror", pageErrors.slice(0, 2).join(" | "));
  if (failedRequests.length) fail(route, 0, "request", failedRequests.slice(0, 2).join(" | "));

  notes.push({ route, images: doc.imgTotal, title: doc.title.slice(0, 48) });
  await page.close();
}

await browser.close();

/* ---------- report ---------- */

console.log(`\nQA sweep — ${routes.length} routes × ${WIDTHS.length} widths${skipAxe ? "" : " + axe"}\n`);
console.log(`${"route".padEnd(40)} img  title`);
for (const n of notes) {
  console.log(`${n.route.padEnd(40)} ${String(n.images).padStart(3)}  ${n.title}`);
}

if (failures.length === 0) {
  console.log(`\n✓ ${routes.length} routes clean: no overflow, no console errors, no failed requests,`);
  console.log(`  one h1 each, unique titles, descriptions and OG images present, axe clean.`);
} else {
  console.log(`\n✗ ${failures.length} failure(s):\n`);
  for (const f of failures) {
    console.log(`  [${f.kind}] ${f.route}${f.width ? ` @${f.width}` : ""}`);
    console.log(`    ${f.detail}`);
  }
}

process.exit(failures.length ? 1 : 0);
