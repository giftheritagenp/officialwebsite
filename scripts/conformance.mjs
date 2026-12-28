/**
 * Spec conformance — asserts the live build against the values recorded in
 * audit/01-tokens.md, which were extracted from the reference site's own CSS.
 *
 * This is not a substitute for comparing screenshots: it only proves that the
 * geometry we did measure from the reference survived. Headings use the
 * original Mona Sans display face; body copy remains Geist Mono.
 *
 * Usage: npm run conformance   (dev server on :3000)
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000/";

// Reference breakpoints: 1440 (base), 1200–1439, 810–1199, ≤809
const WIDTHS = [1920, 1440, 1200, 1024, 810, 809, 390, 360];

const EXPECTED_H1 = (w) => (w >= 1200 ? 168 : w >= 810 ? 112 : 64);

const browser = await puppeteer.launch({
  args: chromium.args,
  executablePath: await chromium.executablePath(),
  headless: true,
});

const results = [];

for (const width of WIDTHS) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 900 });
  await page.goto(BASE_URL, { waitUntil: "networkidle2", timeout: 60000 });

  const m = await page.evaluate(() => {
    const px = (v) => Math.round(parseFloat(v) * 100) / 100;
    const q = (sel) => document.querySelector(sel);
    const cs = (el) => (el ? getComputedStyle(el) : null);

    const h1 = q("h1");
    const h2 = q("main section h2");
    const featureTitle = q('main section[aria-label="New arrivals"] article[data-variant="feature"] h3');
    const wrap = q("main .wrap") ?? q(".wrap");
    const section = q('main section[aria-label="New arrivals"]');
    const primary = q('main a[class*="primary"]');
    const catCard = q('main section[aria-label="Find your fit"] a[class*="card"]');
    // The Instagram gallery is a grid on desktop and a looping track on mobile.
    const igViewport = q('main section[aria-label="Instagram"] [class*="viewport"]');
    const igDisplay = cs(igViewport)?.display;
    const igGrid = igDisplay === "grid" ? igViewport : null;
    const igGroup = igViewport?.querySelector('[class*="group"]');
    const igTile = q('main section[aria-label="Instagram"] [class*="tile"]');
    const header = q("header");
    const body = cs(document.body);

    return {
      h1: h1 ? px(cs(h1).fontSize) : null,
      h1Family: cs(h1)?.fontFamily.split(",")[0].replace(/"/g, "") ?? null,
      h1Variation: cs(h1)?.fontVariationSettings ?? null,
      h1LineHeight: h1 ? +(parseFloat(cs(h1).lineHeight) / parseFloat(cs(h1).fontSize)).toFixed(3) : null,
      h1Tracking: h1 ? cs(h1).letterSpacing : null,
      h2: h2 ? px(cs(h2).fontSize) : null,
      featureTitleFamily: cs(featureTitle)?.fontFamily.split(",")[0].replace(/"/g, "") ?? null,
      wrapMax: wrap ? px(cs(wrap).maxWidth) : null,
      wrapPad: wrap ? px(cs(wrap).paddingLeft) : null,
      sectionPadY: section ? px(cs(section).paddingTop) : null,
      btnPad: primary ? `${px(cs(primary).paddingTop)} ${px(cs(primary).paddingRight)}` : null,
      btnFont: primary ? px(cs(primary).fontSize) : null,
      btnRadius: primary ? cs(primary).borderRadius : null,
      catCardH: catCard ? Math.round(catCard.getBoundingClientRect().height) : null,
      igCols: igGrid ? cs(igGrid).gridTemplateColumns.split(" ").length
        : igDisplay === "block" ? "slider" : null,
      igGap: igGrid ? cs(igGrid).gap : cs(igGroup)?.gap ?? null,
      igTileH: igTile ? Math.round(igTile.getBoundingClientRect().height) : null,
      featureCardH: (() => {
        const el = q('main section[aria-label="New arrivals"] article [class*="media"]');
        return el ? Math.round(el.getBoundingClientRect().height) : null;
      })(),
      gridCardH: (() => {
        const el = q('main section[aria-label="Bestsellers"] article [class*="media"]');
        return el ? Math.round(el.getBoundingClientRect().height) : null;
      })(),
      wordmarkPct: (() => {
        const wm = q("footer a[class*=wordmark]");
        if (!wm) return null;
        const box = wm.closest("div");
        const cs = getComputedStyle(wm);
        const probe = document.createElement("span");
        probe.textContent = wm.textContent.trim();
        probe.style.cssText = `position:absolute;white-space:nowrap;font-family:${cs.fontFamily};font-size:${cs.fontSize};letter-spacing:${cs.letterSpacing};font-variation-settings:${cs.fontVariationSettings};text-transform:uppercase`;
        document.body.appendChild(probe);
        const w = probe.getBoundingClientRect().width;
        probe.remove();
        return +((w / box.getBoundingClientRect().width) * 100).toFixed(1);
      })(),
      gridCols: (() => {
        const el = q('main section[aria-label="Bestsellers"] div[class*="grid"]');
        return el ? getComputedStyle(el).gridTemplateColumns.split(" ").length : null;
      })(),
      reviewW: (() => {
        const el = q('main section[aria-label="Reviews"] figure');
        return el ? Math.round(el.getBoundingClientRect().width) : null;
      })(),
      reviewH: (() => {
        const el = q('main section[aria-label="Reviews"] figure');
        return el ? Math.round(el.getBoundingClientRect().height) : null;
      })(),
      headerH: header ? Math.round(header.getBoundingClientRect().height) : null,
      bodyBg: body.backgroundColor,
      bodyColor: body.color,
      bodyFamily: body.fontFamily.split(",")[0].replace(/"/g, ""),
    };
  });

  results.push({ width, ...m });
  await page.close();
}

const pad = (v, n = 7) => String(v ?? "—").padEnd(n);
const row = (label, getter, expectedFor, tolerance = 1, minimum = false) => {
  const cells = results.map((r) => {
    const actual = getter(r);
    const expected = expectedFor(r.width);
    const ok =
      expected === undefined || expected === null
        ? "?"
        : typeof expected === "number" && typeof actual === "number"
          // minimum=true: actual may legitimately exceed the expected floor
          // (review cards grow past their min-height with long quotes).
          ? (minimum ? actual >= expected - tolerance : Math.abs(actual - expected) <= tolerance)
            ? "ok"
            : "MISMATCH"
          : String(actual) === String(expected)
            ? "ok"
            : "MISMATCH";
    return `${pad(actual)}${ok === "ok" ? "" : " ←" + expected}`;
  });
  console.log(label.padEnd(22) + cells.join(""));
};

console.log("\nwidth".padEnd(22) + results.map((r) => pad(r.width)).join(""));
row("h1 font-size", (r) => r.h1, (w) => EXPECTED_H1(w));
row("h2 font-size", (r) => r.h2, (w) => (w >= 1200 ? 64 : w >= 810 ? 48 : 36));
row("h1 line-height", (r) => r.h1LineHeight, () => 0.86, 0.01);
row("h1 tracking (em)", (r) => (r.h1 && r.h1Tracking ? Number((parseFloat(r.h1Tracking) / r.h1).toFixed(3)) : null),
    () => -0.01, 0.002);
console.log("");
row("wrap max-width", (r) => r.wrapMax, () => 1440);
row("wrap pad-inline", (r) => r.wrapPad, (w) => (w >= 1200 ? 24 : w >= 810 ? 20 : 16));
// New arrivals is the first block under the hero: top-only padding
row("new-arrivals pad-top", (r) => r.sectionPadY, (w) => (w >= 1200 ? 64 : w >= 810 ? 72 : 48));
row("header height", (r) => r.headerH, () => 88);
console.log("");
row("btn padding", (r) => r.btnPad, () => "17 26");
row("btn font-size", (r) => r.btnFont, () => 12);
row("btn radius", (r) => r.btnRadius, () => "0px");
console.log("");
row("category card h", (r) => r.catCardH, (w) => (w >= 1200 ? 640 : w >= 810 ? 420 : 440));
console.log("");
// Review cards are fluid below desktop: width = clamp(300px, 38vw, 340px)
// at tablet, clamp(260px, 72vw, 320px) on phone/small tablet, and
// clamp(240px, 78vw, 260px) under 360px. Heights are min-height floors
// (515/460/360/340) — cards grow past them with long quotes, so the
// height row asserts "at least the floor", never an exact fixed height.
row("review card w", (r) => r.reviewW, (w) =>
  w >= 1200 ? 340
  : w >= 810 ? Math.round(Math.min(340, Math.max(300, w * 0.38)))
  : w > 359.98 ? Math.round(Math.min(320, Math.max(260, w * 0.72)))
  : Math.round(Math.min(260, Math.max(240, w * 0.78))));
row("review card h", (r) => r.reviewH, (w) =>
  w >= 1200 ? 515 : w >= 810 ? 460 : w > 359.98 ? 360 : 340, 1, true);
row("ig columns / slider", (r) => r.igCols, (w) => (w >= 1200 ? 6 : w >= 810 ? 3 : "slider"));
row("ig tile h", (r) => r.igTileH, (w) =>
  w >= 1200 ? 300 : w >= 810 ? 338 : Math.round(Math.max(220, Math.min(w * 0.72, 320))));
row("ig gap", (r) => r.igGap, (w) => (w >= 810 ? "0px" : "12px"));
console.log("");
// The 688:976 featured tile scales with the half-width desktop column; on
// smaller screens it becomes a wide full-row image before the four-card grid.
row("feature card h", (r) => r.featureCardH, (w) => {
  if (w >= 1024) {
    const pad = w >= 1200 ? 24 : 20;
    const gap = w >= 1200 ? 16 : 12;
    const tileWidth = (Math.min(w, 1440) - pad * 2 - gap) / 2;
    return Math.round(tileWidth * 976 / 688);
  }
  return w >= 810 ? 640 : Math.round(Math.max(460, Math.min(w * 0.65, 600)));
});
// Desktop Bestsellers keep the 425px framed photo. On smaller screens their
// 4:5 images sit inside the shared 1px border and 10px image mat: two columns
// on phones, three on tablets.
row("grid card h", (r) => r.gridCardH, (w) => {
  if (w >= 810) return 425;
  const columns = w >= 600 ? 3 : 2;
  const gap = w >= 600 ? 12 : 8;
  return Math.round((((w - 32 - (columns - 1) * gap) / columns) - 22) * 5 / 4);
});
row("bestsellers cols", (r) => r.gridCols, (w) => (w >= 1200 ? 4 : w >= 600 ? 3 : 2));
console.log("");
// 102% by design; below 810px subpixel glyph rounding drifts it a few
// tenths of a percent, which is invisible and still spans the footer
row("wordmark width %", (r) => r.wordmarkPct, () => 102, 4);

console.log("\n--- fixed tokens (1440) ---");
const m1440 = results.find((r) => r.width === 1440);
for (const [k, expected] of [
  ["bodyBg", "rgb(241, 239, 234)"],
  ["bodyColor", "rgb(14, 14, 14)"],
  ["bodyFamily", "GeistMono"],
  ["h1Family", "Mona Sans"],
  ["h1Variation", '"wdth" 75, "wght" 800'],
  ["featureTitleFamily", "Mona Sans"],
]) {
  const actual = m1440[k];
  console.log(`${k.padEnd(16)} ${pad(actual, 28)} ${actual === expected ? "ok" : "MISMATCH ← " + expected}`);
}

await browser.close();
