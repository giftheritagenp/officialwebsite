#!/usr/bin/env node
/**
 * Local-only, end-to-end media fidelity check. Upload a JPEG, PNG, animated
 * GIF and browser-generated playable WebM via the same Payload REST endpoint as
 * the admin; compare saved bytes and HTTP responses, including video ranges.
 * Check the original URLs in storefront cards and detail-page playback, then
 * remove only the temporary records/files created here.
 *
 * Usage: LD_LIBRARY_PATH=/tmp/al2023/lib BASE_URL=http://localhost:3000 npm run qa:media
 * (LD_LIBRARY_PATH is only needed when Chromium's system libraries live there.)
 */
import { createClient } from "@libsql/client";
import chromium from "@sparticuz/chromium";
import { pbkdf2Sync, randomBytes } from "node:crypto";
import { readFile, readdir, rm } from "node:fs/promises";
import path from "node:path";
import puppeteer from "puppeteer-core";

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
if (!["localhost", "127.0.0.1"].includes(new URL(BASE).hostname)) {
  throw new Error("Media mutation QA must run against a local server, never a shared preview or production.");
}
const db = createClient({ url: process.env.DATABASE_URI ?? "file:./payload.db" });
const suffix = randomBytes(6).toString("hex");
const prefix = `qa-media-${suffix}`;
const slug = `${prefix}-product`;
const email = `${prefix}@example.test`;
const password = randomBytes(28).toString("hex");
const mediaIds = [];
let productId;
let userId;
let token;
let browser;
let passed = 0;

function check(label, okay, detail = "") {
  console.log(`${okay ? "✓" : "✗"} ${label}${detail ? ` — ${detail}` : ""}`);
  if (!okay) throw new Error(label);
  passed += 1;
}

async function api(method, endpoint, body) {
  const response = await fetch(`${BASE}/api/${endpoint}`, {
    method,
    headers: { Authorization: `JWT ${token}`, ...(body ? { "content-type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(`${method} /api/${endpoint}: ${response.status} ${JSON.stringify(result).slice(0, 350)}`);
  return result;
}

async function upload(name, type, bytes) {
  const form = new FormData();
  form.set("_payload", JSON.stringify({ alt: `Temporary QA ${type}` }));
  form.set("file", new Blob([bytes], { type }), `${prefix}-${name}`);
  const response = await fetch(`${BASE}/api/media`, {
    method: "POST", headers: { Authorization: `JWT ${token}` }, body: form,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(`POST /api/media: ${response.status} ${JSON.stringify(result).slice(0, 400)}`);
  const doc = result.doc;
  mediaIds.push(doc.id);
  const expectedUrl = `/api/media/file/${encodeURIComponent(doc.filename)}`;
  check(`${name} has an original URL, not a derived size`, doc.url === expectedUrl &&
    !Object.values(doc.sizes ?? {}).some((size) => size?.url), doc.url);
  check(`${name} admin preview does not select a smaller file`,
    type.startsWith("image/") ? doc.thumbnailURL === doc.url : !doc.thumbnailURL);
  const saved = await readFile(path.join("public/media", doc.filename));
  check(`${name} saved exactly the uploaded bytes`, Buffer.compare(saved, bytes) === 0 &&
    doc.filesize === bytes.length, `${bytes.length} bytes`);
  const delivered = await fetch(`${BASE}${doc.url}`, { headers: { "Cache-Control": "no-cache" } });
  const body = Buffer.from(await delivered.arrayBuffer());
  check(`${name} HTTP body is byte-for-byte identical`, delivered.status === 200 &&
    delivered.headers.get("content-type")?.startsWith(type) &&
    delivered.headers.get("cache-control")?.includes("no-transform") &&
    Buffer.compare(body, bytes) === 0, `HTTP ${delivered.status}, ${body.length} bytes`);
  return doc;
}

/** Headless Chromium records a real, decodable two-frame WebM. We do not
 * commit a large third-party video fixture or depend on ffmpeg at test time. */
async function makeWebM(page) {
  const byteArray = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 48;
    const context = canvas.getContext("2d");
    const stream = canvas.captureStream(10);
    const recorder = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp8" });
    const chunks = [];
    recorder.ondataavailable = (event) => chunks.push(event.data);
    const finished = new Promise((resolve) => { recorder.onstop = resolve; });
    recorder.start();
    for (const color of ["#a34230", "#3d6b79", "#f5f1e8"]) {
      context.fillStyle = color;
      context.fillRect(0, 0, canvas.width, canvas.height);
      await new Promise((resolve) => setTimeout(resolve, 170));
    }
    recorder.stop();
    await finished;
    stream.getTracks().forEach((track) => track.stop());
    return [...new Uint8Array(await new Blob(chunks).arrayBuffer())];
  });
  const bytes = Buffer.from(byteArray);
  check("browser made a nonempty original WebM", bytes.length > 100);
  return bytes;
}

try {
  browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
  const page = await browser.newPage();
  const videoBytes = await makeWebM(page);
  const jpegBytes = await readFile("public/images/soap-rose.jpg");
  const pngBytes = await readFile("public/images/brand-icon.png");
  // Two frames of a valid 2x2 GIF; tests the animated-image path, which
  // Payload+Sharp would re-encode even without any configured image sizes.
  const gifBytes = Buffer.from(
    "474946383961020002008000004c6971ff000021ff0b4e45545343415045322e300301000000" +
    "21f904050a0000002c00000000020002000002028c5300" +
    "21f904050a0000002c00000000020002000002028c53003b", "hex",
  );

  // Never use the real admin credentials or change a real account. The throwaway
  // user is limited to this local SQLite database and removed in finally.
  const salt = randomBytes(32).toString("hex");
  const hash = `pbkdf2-sha256-100k-v1:${pbkdf2Sync(password, salt, 100000, 32, "sha256").toString("hex")}`;
  const inserted = await db.execute({
    sql: "INSERT INTO users (name, role, email, salt, hash) VALUES (?, 'admin', ?, ?, ?) RETURNING id",
    args: ["Temporary media QA", email, salt, hash],
  });
  userId = inserted.rows[0].id;
  const login = await fetch(`${BASE}/api/users/login`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  token = (await login.json()).token;
  check("temporary admin authenticates", login.ok && Boolean(token));

  // Seeded installs also contain pre-change derivatives; the original must
  // still be available at its own URL and contain the original seed bytes.
  const existing = (await api("GET", "media?limit=100&depth=0")).docs
    .find((doc) => doc.filename === "soap-rose.jpg");
  const oldResponse = existing && await fetch(`${BASE}${existing.url}`);
  check("existing upload still delivers the original rather than a resized copy",
    existing?.url === "/api/media/file/soap-rose.jpg" && oldResponse?.status === 200 &&
    Buffer.compare(Buffer.from(await oldResponse.arrayBuffer()), jpegBytes) === 0);

  const jpg = await upload("photo.jpg", "image/jpeg", jpegBytes);
  const png = await upload("original.png", "image/png", pngBytes);
  const gif = await upload("animation.gif", "image/gif", gifBytes);
  const video = await upload("clip.webm", "video/webm", videoBytes);
  check("animated GIF and WebM retain their file types", gif.mimeType === "image/gif" && video.mimeType === "video/webm");

  const files = (await readdir("public/media")).filter((file) => file.startsWith(prefix));
  check("future uploads do not generate thumbnail/card/wide files", files.length === 4,
    files.join(", "));
  const partial = await fetch(`${BASE}${video.url}`, { headers: { Range: "bytes=13-57" } });
  check("video byte-range response contains exactly the original slice", partial.status === 206 &&
    partial.headers.get("content-range") === `bytes 13-57/${videoBytes.length}` &&
    partial.headers.get("cache-control")?.includes("no-transform") &&
    Buffer.compare(Buffer.from(await partial.arrayBuffer()), videoBytes.subarray(13, 58)) === 0);

  const collection = (await api("GET", "product-collections?limit=1&depth=0")).docs[0];
  check("local catalogue is seeded", Boolean(collection));
  const created = await api("POST", "products", {
    title: `Media QA product ${suffix}`, sku: `MEDIA-QA-${suffix}`,
    meta: { slug }, pricing: { price: 123, stock: 1 }, featuredBestSeller: true,
    collections: [collection.id],
    story: { gallery: [{ image: jpg.id }, { image: png.id }, { image: gif.id }, { image: video.id }] },
  });
  productId = created.doc.id;

  await page.goto(`${BASE}/shop/${slug}`, { waitUntil: "networkidle2" });
  const gallery = await page.evaluate(() => ({
    images: [...document.querySelectorAll('main div[class*="shot"] img')].map((img) => ({
      src: img.getAttribute("src"), fit: getComputedStyle(img).objectFit,
    })),
    video: document.querySelector('main div[class*="shot"] video')?.getAttribute("src"),
    videoControls: document.querySelector('main div[class*="shot"] video')?.controls,
  }));
  check("product gallery uses original image URLs in editor order", gallery.images.length === 3 &&
    gallery.images[0].src === jpg.url && gallery.images[1].src === png.url &&
    gallery.images[2].src === gif.url, JSON.stringify(gallery.images));
  check("product gallery images cover their cards",
    gallery.images.every((image) => image.fit === "cover"), JSON.stringify(gallery.images));
  check("product video points to the untranscoded upload with controls",
    gallery.video === video.url && gallery.videoControls);
  await page.waitForFunction(() => {
    const element = document.querySelector('main div[class*="shot"] video');
    return element && element.readyState >= 1 && element.videoWidth > 0;
  }, { timeout: 10000 });
  check("browser decodes the uploaded video", await page.$eval("main video", (element) =>
    element.videoWidth === 64 && element.videoHeight === 48));

  await page.goto(`${BASE}/collection?category=${encodeURIComponent(collection.slug)}`, { waitUntil: "networkidle2" });
  const cardImage = await page.$eval(`main article a[href="/shop/${slug}"] img`, (img) => img.getAttribute("src"));
  check("collection card requests the original, not a card derivative", cardImage === jpg.url, cardImage);
  await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
  const bestsellerImage = await page.$eval(`main article a[href="/shop/${slug}"] img`, (img) => img.getAttribute("src"));
  check("bestseller card requests the original, not a card derivative", bestsellerImage === jpg.url, bestsellerImage);

  console.log(`\n${passed} media upload, delivery, range and storefront checks passed.`);
} finally {
  // Delete relationships first, then uploads. No seeded records or files are
  // modified, and even a failing assertion still attempts full cleanup.
  for (const [collection, ids] of [["products", productId ? [productId] : []], ["media", mediaIds.reverse()]]) {
    for (const id of ids) {
      try { await api("DELETE", `${collection}/${id}`); }
      catch (error) { console.error(`Could not remove temporary ${collection} ${id}:`, error); process.exitCode = 1; }
    }
  }
  try {
    if (userId) await db.execute({ sql: "DELETE FROM users WHERE id = ?", args: [userId] });
  } catch (error) { console.error("Could not remove temporary admin:", error); process.exitCode = 1; }
  // A failed upload can leave an orphan file without returning a document ID.
  // Only this run's unguessable, temporary filenames are eligible for cleanup.
  try {
    for (const file of (await readdir("public/media")).filter((name) => name.startsWith(`${prefix}-`))) {
      await rm(path.join("public/media", file));
    }
  } catch (error) { console.error("Could not remove temporary media files:", error); process.exitCode = 1; }
  await browser?.close();
  db.close();
}
