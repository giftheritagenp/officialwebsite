import http from "node:http";
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

// host page on a DIFFERENT origin that embeds the admin in an iframe,
// exactly like a preview pane embedding the sandbox app
const host = http.createServer((req, res) => {
  res.writeHead(200, { "content-type": "text/html" });
  res.end(`<!doctype html><body style="margin:0">
    <iframe src="http://localhost:3000/admin/login" style="width:1280px;height:900px;border:0"></iframe>
  </body>`);
});
await new Promise((r) => host.listen(4000, "127.0.0.1", r));

const browser = await puppeteer.launch({
  args: [...chromium.args, "--host-resolver-rules=MAP preview.host 127.0.0.1"],
  executablePath: await chromium.executablePath(),
  headless: true,
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
page.on("console", (m) => m.type() === "error" && console.log("console:", m.text().slice(0, 120)));

await page.goto("http://127.0.0.1:4000/", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 2500));
let frame = page.frames().find((f) => f.url().includes("/admin"));
console.log("iframe loaded:", Boolean(frame), page.frames().map((f) => f.url()).join(" | ").slice(0, 160));
if (!frame) { await browser.close(); host.close(); process.exit(1); }

const notice = await frame.evaluate(() => document.body.innerText).catch(() => "");
console.log("notice shown:", /own tab/i.test(notice));

await frame.type('input[name="email"]', "hello@giftheritagenepal.com");
await frame.type('input[name="password"]', "Heritage@2026");
await frame.click('button[type="submit"]');
await new Promise((r) => setTimeout(r, 4000));

console.log("iframe url after login:", frame.url());
const text = await frame.evaluate(() => document.body.innerText).catch(() => "");
console.log("still on login form:", /Sign in|Email|Password/i.test(text.slice(0, 400)));
console.log("dashboard visible:", /Good to see you/i.test(text));

const cookies = await page.cookies("http://localhost:3000");
console.log("payload-token stored:", cookies.some((c) => c.name === "payload-token"));

await browser.close();
host.close();
