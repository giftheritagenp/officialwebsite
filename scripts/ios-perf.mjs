/**
 * iPhone-class performance probe.
 *
 * Emulates an iPhone viewport (390×844, DPR 3, touch), a mid-tier mobile CPU
 * (CDP CPU throttle) and a 4G network, then measures the things that actually
 * decide whether the storefront feels slow on iOS Safari:
 *
 *   - transfer weight (total + images) and how many original-size photos load
 *   - FCP / LCP / CLS
 *   - main-thread work (script, style, layout) from CDP Performance metrics
 *   - frame pacing and long tasks while scrolling the whole page
 *   - whether the page keeps animating at rest (a perpetual rAF loop drains
 *     battery and leaves no idle time on a phone)
 *
 * Usage:
 *   BASE_URL=http://localhost:3100/ npm run perf:ios
 *   BASE_URL=http://localhost:3100/ npm run perf:ios -- --cpu 6 --json
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3100/";
const args = process.argv.slice(2);
const cpuRate = Number(valueOf("--cpu") ?? 4);
const jsonOut = args.includes("--json");
// By default, walk the page once so every rendition it needs is already in the
// image cache. Without this, a first run measures sharp encoding rather than
// the storefront (production caches renditions at the edge after the first hit).
const warmup = !args.includes("--cold");
const label = valueOf("--label") ?? "ios";

function valueOf(flag) {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
}

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";

async function launch() {
  return puppeteer.launch({
    args: [...chromium.args, "--enable-gpu-rasterization"],
    executablePath: await chromium.executablePath(),
    headless: true,
  });
}

if (warmup) {
  // A throwaway browser walks the page so the server has generated every
  // rendition. It is closed before measuring, so the measured page still pays
  // a first-visit network cost (bytes and LCP stay honest).
  const warmsBrowser = await launch();
  const warms = await warmsBrowser.newPage();
  await warms.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await warms.goto(BASE_URL, { waitUntil: "load", timeout: 120000 });
  await warms.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo(0, 0);
  });
  await new Promise((r) => setTimeout(r, 2500));
  await warmsBrowser.close();
}

const browser = await launch();
const page = await browser.newPage();
await page.setUserAgent(IPHONE_UA);
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });

const client = await page.createCDPSession();
await client.send("Network.enable");
await client.send("Network.emulateNetworkConditions", {
  offline: false,
  latency: 100,
  downloadThroughput: (16 * 1024 * 1024) / 8, // 16 Mbps — a realistic 4G phone
  uploadThroughput: (4 * 1024 * 1024) / 8,
});
await client.send("Emulation.setCPUThrottlingRate", { rate: cpuRate });
await client.send("Performance.enable");

// Request-level byte accounting (encodedDataLength includes headers).
const requestBytes = new Map();
const requestType = new Map();
const requestUrl = new Map();
client.on("Network.responseReceived", (event) => {
  requestType.set(event.requestId, event.type);
  requestUrl.set(event.requestId, event.response.url);
});
client.on("Network.loadingFinished", (event) => {
  requestBytes.set(event.requestId, event.encodedDataLength);
});

await page.evaluateOnNewDocument(() => {
  window.__probe = { cls: 0, lcp: 0, lcpEl: "", longTasks: 0, longTaskTime: 0, longestTask: 0, fcp: 0 };
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.hadRecentInput) continue;
      window.__probe.cls += entry.value;
    }
  }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((list) => {
    const last = list.getEntries().at(-1);
    if (!last) return;
    window.__probe.lcp = last.startTime;
    const el = last.element;
    window.__probe.lcpEl = el ? `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.split(" ")[0].slice(0, 30) : ""}` : "?";
  }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.name === "first-contentful-paint") window.__probe.fcp = entry.startTime;
    }
  }).observe({ type: "paint", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      window.__probe.longTasks += 1;
      window.__probe.longTaskTime += entry.duration;
      window.__probe.longestTask = Math.max(window.__probe.longestTask, entry.duration);
    }
  }).observe({ type: "longtask", buffered: true });
});

const navStart = Date.now();
await page.goto(BASE_URL, { waitUntil: "load", timeout: 120000 });
// Give the app a moment to hydrate, then let the network settle.
await page.waitForFunction(() => document.readyState === "complete", { timeout: 60000 });
await new Promise((resolve) => setTimeout(resolve, 2500));
const loadMs = Date.now() - navStart;

const loadMetrics = await metrics(client);

const firstView = await page.evaluate(() => ({
  ...window.__probe,
  dpr: window.devicePixelRatio,
  height: document.body.scrollHeight,
  images: [...document.images].map((img) => ({
    src: img.currentSrc || img.src,
    loaded: img.complete && img.naturalWidth > 0,
    w: img.naturalWidth,
    h: img.naturalHeight,
    shown: Math.round(img.getBoundingClientRect().width),
  })),
}));

/* ---------- idle animation probe ---------- */
const idle = await page.evaluate(async () => {
  let frames = 0;
  const realRaf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => {
    frames += 1;
    return realRaf(cb);
  };
  // Also count rAF callbacks already scheduled from before the patch.
  let ticks = 0;
  const stopAt = performance.now() + 2000;
  const tick = () => {
    ticks += 1;
    if (performance.now() < stopAt) realRaf(tick);
  };
  realRaf(tick);
  await new Promise((resolve) => setTimeout(resolve, 2000));
  window.requestAnimationFrame = realRaf;
  return { rafCallbacks: frames, pageFrames: ticks };
});

/* ---------- scripted scroll + frame pacing ---------- */
const cpuBefore = await metrics(client);
const scroll = await page.evaluate(async () => {
  const probe = window.__probe;
  const before = {
    longTasks: probe.longTasks,
    longTaskTime: probe.longTaskTime,
    longest: probe.longestTask,
  };

  const frames = [];
  let last = performance.now();
  let scrolling = true;
  const step = () => {
    const now = performance.now();
    frames.push(now - last);
    last = now;
    if (scrolling) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);

  const max = document.body.scrollHeight - window.innerHeight;
  const duration = 4000;
  const start = performance.now();
  await new Promise((resolve) => {
    const run = () => {
      const t = Math.min(1, (performance.now() - start) / duration);
      window.scrollTo(0, max * t);
      if (t < 1) requestAnimationFrame(run);
      else resolve();
    };
    requestAnimationFrame(run);
  });
  // Let the last in-view animations settle before stopping the recorder.
  await new Promise((resolve) => setTimeout(resolve, 600));
  scrolling = false;
  await new Promise((resolve) => requestAnimationFrame(() => resolve()));

  const sorted = [...frames].sort((a, b) => a - b);
  const sum = frames.reduce((n, v) => n + v, 0);
  const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0;
  return {
    frames: frames.length,
    avgFps: +(1000 / (sum / frames.length)).toFixed(1),
    p50: +pct(0.5).toFixed(1),
    p95: +pct(0.95).toFixed(1),
    worst: +sorted[sorted.length - 1]?.toFixed(1),
    over32ms: frames.filter((f) => f > 32).length,
    over50ms: frames.filter((f) => f > 50).length,
    over100ms: frames.filter((f) => f > 100).length,
    longTasks: probe.longTasks - before.longTasks,
    longTaskTime: Math.round(probe.longTaskTime - before.longTaskTime),
    longest: Math.round(probe.longestTask),
    scrolledTo: window.scrollY,
  };
});
const cpuAfter = await metrics(client);

/* ---------- byte accounting ---------- */
const byType = new Map();
let total = 0;
let images = 0;
let imageCount = 0;
for (const [id, bytes] of requestBytes) {
  const type = requestType.get(id) ?? "Other";
  total += bytes;
  byType.set(type, (byType.get(type) ?? 0) + bytes);
  if (type === "Image") {
    images += bytes;
    imageCount += 1;
  }
}
const imageRequests = [...requestBytes]
  .filter(([id]) => requestType.get(id) === "Image")
  .map(([id, bytes]) => ({ url: requestUrl.get(id) ?? "", bytes }));

const mb = (n) => +(n / 1024 / 1024).toFixed(1);
const report = {
  label,
  url: BASE_URL,
  cpuThrottle: cpuRate,
  loadWallMs: loadMs,
  fcp: Math.round(firstView.fcp),
  lcp: Math.round(firstView.lcp),
  lcpEl: firstView.lcpEl,
  cls: +firstView.cls.toFixed(3),
  pageHeight: firstView.height,
  transferredMB: mb(total),
  imageMB: mb(images),
  imageRequests: imageCount,
  byTypeMB: Object.fromEntries([...byType].map(([k, v]) => [k, mb(v)])),
  biggestImages: imageRequests
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, 5)
    .map((i) => {
      const url = new URL(i.url, BASE_URL);
      const name = url.pathname.startsWith("/_next/image")
        ? `rendition ${url.searchParams.get("w")}w ${url.searchParams.get("q") ? "q" + url.searchParams.get("q") : ""}`
        : url.pathname.split("/").pop();
      return `${name} (${Math.round(i.bytes / 1024)} KB)`;
    }),
  // Density from the *served rendition* width (naturalWidth reports the
  // density-corrected intrinsic size in Chrome, which hides the overshoot).
  oversizedImages: firstView.images
    .filter((img) => img.loaded && img.shown > 0)
    .map((img) => {
      const served = Number(new URL(img.src, BASE_URL).searchParams.get("w")) || img.w;
      return {
        shown: img.shown,
        served,
        density: +(served / (img.shown * firstView.dpr)).toFixed(2),
      };
    })
    .filter((img) => img.density > 1.4)
    .slice(0, 8),
  loadMainThread: diff(loadMetrics),
  scrollMainThread: diff(cpuAfter, cpuBefore),
  idle,
  scroll,
};

function diff(after, before = {}) {
  const out = {};
  for (const key of ["TaskDuration", "ScriptDuration", "LayoutDuration", "RecalcStyleDuration", "LayoutCount", "RecalcStyleCount", "JSHeapUsedSize", "Nodes"]) {
    if (after[key] == null) continue;
    const value = after[key] - (before[key] ?? 0);
    out[key] = key.endsWith("Count") || key === "Nodes" ? Math.round(value) : +(value * 1000).toFixed(0); // ms
  }
  return out;
}

async function metrics(session) {
  const { metrics: list } = await session.send("Performance.getMetrics");
  return Object.fromEntries(list.map((m) => [m.name, m.value]));
}

await browser.close();

if (jsonOut) {
  console.log(JSON.stringify(report, null, 2));
} else {
  const row = (k, v) => console.log(`${k.padEnd(28)} ${v}`);
  console.log(`\n── ${label} ── ${BASE_URL} (iPhone 390×844 @3x, CPU ÷${cpuRate}, 4G)\n`);
  row("Page height", `${report.pageHeight}px`);
  row("Load (wall)", `${report.loadWallMs} ms`);
  row("FCP / LCP", `${report.fcp} / ${report.lcp} ms  (${report.lcpEl})`);
  row("CLS", report.cls);
  row("Transferred", `${report.transferredMB} MB  (images ${report.imageMB} MB in ${report.imageRequests} requests)`);
  row("By type (MB)", JSON.stringify(report.byTypeMB));
  row("Largest images", report.biggestImages.join(", ") || "—");
  row("Over-dense images", report.oversizedImages.map((i) => `${i.shown}px@${firstView.dpr}x→${i.served}w (${i.density}×)`).join(", ") || "none");
  row("Load main thread", `task ${report.loadMainThread.TaskDuration}ms · script ${report.loadMainThread.ScriptDuration}ms · layout ${report.loadMainThread.LayoutDuration}ms · style ${report.loadMainThread.RecalcStyleDuration}ms`);
  row("Idle rAF callbacks", `${report.idle.rafCallbacks} in 2s (page painted ${report.idle.pageFrames} frames)`);
  row("Scroll FPS", `avg ${report.scroll.avgFps} · p50 ${report.scroll.p50}ms · p95 ${report.scroll.p95}ms · worst ${report.scroll.worst}ms`);
  row("Janky frames", `>32ms ${report.scroll.over32ms} · >50ms ${report.scroll.over50ms} · >100ms ${report.scroll.over100ms} (of ${report.scroll.frames})`);
  row("Scroll main thread", `long tasks ${report.scroll.longTasks} (${report.scroll.longTaskTime}ms, longest ${report.scroll.longest}ms) · script ${report.scrollMainThread.ScriptDuration}ms · style ${report.scrollMainThread.RecalcStyleDuration}ms · layout ${report.scrollMainThread.LayoutDuration}ms`);
  console.log("");
}
