/**
 * Core Web Vitals + payload check.
 * Bytes come from the CDP Network domain (Resource Timing reports 0 for some
 * responses); layout-shift entries are captured with their source nodes so a
 * non-zero CLS can be traced to the element that moved.
 *
 * Usage: BASE_URL=http://localhost:3100/ npm run perf
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3100/";
const browser = await puppeteer.launch({
  args: chromium.args,
  executablePath: await chromium.executablePath(),
  headless: true,
});

const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });

await page.evaluateOnNewDocument(() => {
  window.__vitals = { cls: 0, lcp: 0, lcpEl: "", shifts: [] };
  const describe = (node) => {
    if (!node) return "?";
    const el = node.nodeType === 1 ? node : node.parentElement;
    if (!el) return "?";
    const cls = typeof el.className === "string" ? el.className.split(" ")[0].slice(0, 40) : "";
    return `${el.tagName.toLowerCase()}${cls ? "." + cls : ""}`;
  };
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (e.hadRecentInput) continue;
      window.__vitals.cls += e.value;
      window.__vitals.shifts.push({
        value: +e.value.toFixed(4),
        at: Math.round(e.startTime),
        sources: (e.sources ?? []).map((s) => describe(s.node)),
      });
    }
  }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((list) => {
    const last = list.getEntries().at(-1);
    if (last) {
      window.__vitals.lcp = last.startTime;
      const el = last.element;
      window.__vitals.lcpEl = el
        ? `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.split(" ")[0].slice(0, 30) : ""}`
        : "?";
    }
  }).observe({ type: "largest-contentful-paint", buffered: true });
});

// Sum real encoded bytes per resource type.
const client = await page.createCDPSession();
await client.send("Network.enable");
const sizes = new Map();
client.on("Network.loadingFinished", (e) => {
  sizes.set(e.requestId, e.encodedDataLength);
});
const types = new Map();
client.on("Network.responseReceived", (e) => {
  types.set(e.requestId, e.type);
});

await page.goto(BASE_URL, { waitUntil: "networkidle2", timeout: 60000 });

// Read the vitals of the un-scrolled first view: scrolling later would let a
// below-the-fold image take over as the LCP candidate and inflate the number.
const firstView = await page.evaluate(() => ({ ...window.__vitals }));

await page.evaluate(async () => {
  for (let y = 0; y < document.body.scrollHeight; y += 700) {
    window.scrollTo(0, y);
    await new Promise((r) => setTimeout(r, 80));
  }
  window.scrollTo(0, 0);
  await new Promise((r) => setTimeout(r, 900));
});

const data = await page.evaluate(() => {
  const nav = performance.getEntriesByType("navigation")[0];
  const fcp = performance.getEntriesByType("paint").find((p) => p.name === "first-contentful-paint");
  const res = performance.getEntriesByType("resource").map((r) => r.name.split("/").pop().slice(0, 46));
  return { ...window.__vitals, fcp: fcp?.startTime ?? null, dcl: nav?.domContentLoadedEventEnd ?? null, names: res };
});

const byType = {};
let total = 0;
for (const [reqId, size] of sizes) {
  const t = types.get(reqId) ?? "other";
  byType[t] = (byType[t] ?? 0) + size;
  total += size;
}

const kb = (n) => (n / 1024).toFixed(0) + " KB";
console.log(`\nrequests        ${sizes.size}`);
console.log(`total transfer  ${kb(total)}`);
for (const [t, v] of Object.entries(byType).sort((a, b) => b[1] - a[1])) {
  console.log(`  ${t.padEnd(10)} ${kb(v)}`);
}
console.log(`\nFCP             ${data.fcp ? Math.round(data.fcp) + " ms" : "n/a"}`);
console.log(`LCP             ${Math.round(firstView.lcp)} ms  (${firstView.lcpEl})`);
console.log(`CLS             ${firstView.cls.toFixed(4)}   [full-scroll pass: ${data.cls.toFixed(4)}]`);

if (firstView.shifts.length) {
  console.log(`\nlayout shifts in the first view (${firstView.shifts.length}):`);
  for (const s of firstView.shifts.slice(0, 12)) {
    console.log(`  +${s.value} @ ${s.at}ms  ${s.sources.join(", ") || "(no source node)"}`);
  }
}

await browser.close();
