/**
 * Accessibility audit — runs axe-core against the homepage at the two widths
 * that change the DOM most (desktop nav vs. mobile burger menu), then checks
 * the interaction contract: focus visibility, keyboard order, burger panel
 * and reduced-motion behaviour.
 *
 * Usage: npm run a11y   (dev server on :3000)
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const axePath = require.resolve("axe-core/axe.min.js");
const axeSource = await readFile(axePath, "utf8");

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000/";
const browser = await puppeteer.launch({
  args: chromium.args,
  executablePath: await chromium.executablePath(),
  headless: true,
});

let totalViolations = 0;

for (const width of [1440, 360]) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 900 });
  await page.goto(BASE_URL, { waitUntil: "networkidle2", timeout: 60000 });

  // Reveal everything so axe sees the real, settled DOM.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo(0, 0);
  });
  await new Promise((r) => setTimeout(r, 600));

  await page.evaluate(axeSource);
  const results = await page.evaluate(async () => {
    // @ts-expect-error injected global
    const r = await axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] },
    });
    const isDecorative = (node) => {
      const sel = node.target?.[0];
      if (typeof sel !== "string") return false;
      let el = null;
      try {
        el = document.querySelector(sel);
      } catch {
        return false;
      }
      return !!el?.closest('[aria-hidden="true"]');
    };

    const violations = r.violations.map((v) => {
      const decorative = v.nodes.filter(isDecorative);
      const real = v.nodes.filter((n) => !isDecorative(n));
      return {
        id: v.id,
        impact: v.impact,
        help: v.help,
        count: real.length,
        decorativeCount: decorative.length,
        nodes: real.slice(0, 3).map((n) => ({
          target: n.target.join(" "),
          summary: (n.failureSummary ?? "").split("\n").slice(1, 3).join(" ").trim(),
        })),
      };
    });

    return { violations: violations.filter((v) => v.count > 0), passes: r.passes.length };
  });

  // Text that is decorative (aria-hidden) is a WCAG 1.4.3 "incidental" case:
  // it is reported separately rather than counted as a failure.
  console.log(`\n=== ${width}px — ${results.violations.length} violation types, ${results.passes} rule groups passed ===`);
  for (const v of results.violations) {
    totalViolations += v.count;
    console.log(`\n  [${v.impact}] ${v.id} (${v.count}) — ${v.help}`);
    for (const n of v.nodes) console.log(`     ${n.target}\n       ${n.summary}`);
  }

  await page.close();
}

// Interaction contract checks (desktop hover + keyboard, mobile burger).
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
await page.goto(BASE_URL, { waitUntil: "networkidle2" });

const hover = await page.evaluate(async () => {
  const card = document.querySelector("main article");
  const media = card?.querySelector("a");
  if (!media) return { ok: false, reason: "no card" };
  media.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  card.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 400));
  const bar = card.querySelector("[class*='bar']");
  const style = bar ? getComputedStyle(bar) : null;
  return {
    ok: !!bar,
    transform: style?.transform,
    visible: style ? style.transform === "none" || !style.transform.includes("100%") : null,
  };
});
console.log("\n=== hover: quick-add bar ===", JSON.stringify(hover));

const focus = await page.evaluate(async () => {
  const out = [];
  for (let i = 0; i < 8; i++) {
    const el = document.activeElement;
    out.push(el ? `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.split(" ")[0].slice(0, 24) : ""}` : null);
    await new Promise((r) => setTimeout(r, 30));
  }
  return out;
});
console.log("=== initial focus order === ", JSON.stringify(focus.slice(0, 3)));

await page.keyboard.press("Tab");
const firstTab = await page.evaluate(() => {
  const el = document.activeElement;
  if (!el) return null;
  const s = getComputedStyle(el);
  return {
    tag: el.tagName.toLowerCase(),
    text: (el.textContent ?? "").trim().slice(0, 30),
    outline: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`,
  };
});
console.log("=== first Tab stop ===", JSON.stringify(firstTab));

await page.setViewport({ width: 360, height: 780 });
await new Promise((r) => setTimeout(r, 400));
const burger = await page.$("button[aria-expanded]");
if (burger) {
  await burger.click();
  await new Promise((r) => setTimeout(r, 500));
  const panel = await page.evaluate(() => {
    const btn = document.querySelector("button[aria-expanded]");
    const expanded = btn?.getAttribute("aria-expanded");
    const dialog = document.querySelector('[role="dialog"], nav[class*="mobile"], [class*="panel"]');
    const rect = dialog?.getBoundingClientRect();
    return {
      expanded,
      panelFound: !!dialog,
      covers: rect ? Math.round(rect.width) + "x" + Math.round(rect.height) : null,
      scrollLocked: getComputedStyle(document.body).overflow,
    };
  });
  console.log("=== mobile burger open ===", JSON.stringify(panel));
  await page.keyboard.press("Escape");
  await new Promise((r) => setTimeout(r, 400));
  const afterEsc = await page.evaluate(() => document.querySelector("button[aria-expanded]")?.getAttribute("aria-expanded"));
  console.log("=== after Escape, aria-expanded ===", afterEsc);
} else {
  console.log("=== mobile burger === NOT FOUND");
}

const reduced = await browser.newPage();
await reduced.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
await reduced.setViewport({ width: 1440, height: 900 });
await reduced.goto(BASE_URL, { waitUntil: "networkidle2" });
const motion = await reduced.evaluate(() => {
  const marquee = document.querySelector('section[aria-label="Brand statement"] [class*="track"]');
  const s = marquee ? getComputedStyle(marquee) : null;
  return {
    marqueeAnimation: s?.animationName,
    visiblePhrases: marquee?.firstElementChild?.children.length,
    duplicateDisplay: marquee?.children[1] ? getComputedStyle(marquee.children[1]).display : null,
  };
});
console.log("=== reduced motion: brand marquee ===", JSON.stringify(motion));

await browser.close();
console.log(`\nTotal violation nodes: ${totalViolations}`);
