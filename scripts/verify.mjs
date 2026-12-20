/**
 * Phase 4 verification harness.
 *
 * Screenshots the built homepage at every audit breakpoint, scrolls the whole
 * page first so in-view entrances have fired, then reports layout defects:
 * horizontal overflow, elements escaping the viewport, console/page errors,
 * failed requests and font availability.
 *
 * Usage: npm run verify            (dev server on :3000 must be running)
 *        BASE_URL=... npm run verify
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000/";
const OUT_DIR = path.join(process.cwd(), "audit", "screens");
const WIDTHS = [360, 768, 1024, 1440, 1920, 2560];
const SETTLE_MS = 700;

/** Scroll through the document so IntersectionObserver-driven reveals fire. */
async function primeReveals(page) {
  await page.evaluate(async () => {
    const step = window.innerHeight * 0.75;
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 90));
    }
    window.scrollTo(0, document.body.scrollHeight);
    await new Promise((r) => setTimeout(r, 250));
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 150));
  });
}

/** Collect layout + runtime diagnostics for the current page. */
async function diagnose(page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;

    const describe = (el) => {
      const cls = typeof el.className === "string" ? el.className.trim() : "";
      const id = el.id ? `#${el.id}` : "";
      const tag = el.tagName.toLowerCase();
      return `${tag}${id}${cls ? "." + cls.split(/\s+/).slice(0, 3).join(".") : ""}`;
    };

    const offenders = [];
    for (const el of document.querySelectorAll("body *")) {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      // Ignore anything inside a horizontally scrolling/clipping ancestor
      // (marquees, snap scrollers) — those are intentional, and page-level
      // overflow is reported separately via scrollWidth.
      const guarded = (() => {
        for (let a = el; a && a !== document.body; a = a.parentElement) {
          const cs = getComputedStyle(a);
          if (
            ["hidden", "auto", "scroll", "clip"].includes(cs.overflowX) ||
            ["hidden", "auto", "scroll", "clip"].includes(cs.overflow) ||
            cs.clipPath !== "none"
          ) {
            return true;
          }
        }
        return false;
      })();

      if (!guarded && (r.right > vw + 1 || r.left < -1)) {
        if (true) {
          offenders.push({
            el: describe(el),
            left: Math.round(r.left),
            right: Math.round(r.right),
            width: Math.round(r.width),
          });
        }
      }
    }

    const faces = [...document.fonts];
    const geistFace = faces.find((face) => face.family === "GeistMono");
    const monaFace = faces.find((face) => face.family === "Mona Sans");
    const uses = (selector, family) => {
      const el = document.querySelector(selector);
      return Boolean(el && getComputedStyle(el).fontFamily.includes(family));
    };
    const fonts = [
      {
        font: "Geist Mono (body, labels, links)",
        loaded: geistFace?.status === "loaded" &&
          ["body", "main section[aria-label='Hero'] p", "header nav a", "footer a[class*='colLink']"].every(
            (selector) => uses(selector, "GeistMono"),
          ),
      },
      {
        font: "Mona Sans (headings, wordmark)",
        // The wordmark's font family lives on its inner span, not the anchor.
        loaded: monaFace?.status === "loaded" &&
          ["main h1", "main h2", "footer [class*='wordmarkText']"].every(
            (selector) => uses(selector, "Mona Sans"),
          ),
      },
    ];

    const h1 = document.querySelector("h1");
    const h1Box = h1 ? h1.getBoundingClientRect() : null;

    return {
      viewport: vw,
      scrollWidth: document.documentElement.scrollWidth,
      horizontalOverflow: document.documentElement.scrollWidth > vw + 1,
      offenders: offenders.slice(0, 25),
      offenderCount: offenders.length,
      fonts,
      h1: h1Box
        ? { text: h1.textContent.trim(), width: Math.round(h1Box.width), height: Math.round(h1Box.height) }
        : null,
      documentHeight: document.body.scrollHeight,
    };
  });
}

const browser = await puppeteer.launch({
  args: [...chromium.args, "--font-render-hinting=none"],
  executablePath: await chromium.executablePath(),
  headless: true,
});

await mkdir(OUT_DIR, { recursive: true });
const report = [];

for (const width of WIDTHS) {
  const page = await browser.newPage();
  const errors = [];
  const failed = [];

  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("requestfailed", (r) => failed.push(`${r.url()} — ${r.failure()?.errorText}`));

  await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
  await page.goto(BASE_URL, { waitUntil: "networkidle2", timeout: 60000 });
  await primeReveals(page);
  await new Promise((r) => setTimeout(r, SETTLE_MS));

  const diag = await diagnose(page);
  const file = path.join(OUT_DIR, `home-${width}.png`);
  await page.screenshot({ path: file, fullPage: true });

  report.push({ ...diag, errors, failed });
  console.log(
    `${width}px  height=${diag.documentHeight}  overflow=${diag.horizontalOverflow}  offenders=${diag.offenderCount}  consoleErrors=${errors.length}  failedRequests=${failed.length}`,
  );
  if (diag.offenders.length) {
    for (const o of diag.offenders) {
      console.log(`   ⚠ ${o.el}  left=${o.left} right=${o.right} w=${o.width}`);
    }
  }
  for (const f of diag.fonts) console.log(`   font ${f.loaded ? "ok  " : "MISS"} ${f.font}`);
  if (diag.fonts.some((f) => !f.loaded)) process.exitCode = 1;
  for (const f of failed.slice(0, 5)) console.log(`   ✗ request ${f}`);
  for (const e of errors.slice(0, 5)) console.log(`   ✗ console ${e.slice(0, 160)}`);

  await page.close();
}

await writeFile(path.join(OUT_DIR, "report.json"), JSON.stringify(report, null, 2));
await browser.close();
console.log(`\nScreens + report written to ${OUT_DIR}`);
