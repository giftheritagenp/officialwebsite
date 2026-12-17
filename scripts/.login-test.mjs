import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const HOST = process.argv[2] ?? "preview.test";
const base = `http://${HOST}:3000`;

const browser = await puppeteer.launch({
  args: [...chromium.args, `--host-resolver-rules=MAP ${HOST} 127.0.0.1`],
  executablePath: await chromium.executablePath(),
  headless: true,
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
page.on("console", (m) => m.type() === "error" && console.log("console:", m.text().slice(0, 160)));
page.on("response", async (r) => {
  if (r.request().method() === "POST") {
    console.log("POST", r.status(), r.url().slice(0, 90));
    if (r.status() >= 400) console.log("   body:", (await r.text().catch(() => "")).slice(0, 200));
  }
});

await page.goto(`${base}/admin/login`, { waitUntil: "networkidle2", timeout: 60000 });
await page.type('input[name="email"]', "hello@giftheritagenepal.com");
await page.type('input[name="password"]', "Heritage@2026");
await Promise.all([
  page.waitForNavigation({ waitUntil: "networkidle2", timeout: 30000 }).catch(() => {}),
  page.click('button[type="submit"]'),
]);
await new Promise((r) => setTimeout(r, 2500));
console.log("final url:", page.url());
console.log("body:", (await page.evaluate(() => document.body.innerText)).slice(0, 200).replace(/\s+/g, " "));
await browser.close();
