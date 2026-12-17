import http from "node:http";
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const host = http.createServer((req, res) => {
  res.writeHead(200, { "content-type": "text/html" });
  res.end(`<!doctype html><body style="margin:0"><iframe src="http://localhost:3000/diag" style="width:900px;height:800px;border:0"></iframe></body>`);
});
await new Promise((r) => host.listen(4000, "127.0.0.1", r));

const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });

async function run(context) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1000, height: 900 });
  if (context === "iframe") {
    await page.goto("http://127.0.0.1:4000/", { waitUntil: "networkidle2" });
    await new Promise((r) => setTimeout(r, 2000));
  } else {
    await page.goto("http://localhost:3000/diag", { waitUntil: "networkidle2" });
  }
  const target = context === "iframe" ? page.frames().find((f) => f.url().includes("/diag")) : page.mainFrame();
  await target.evaluate(() => [...document.querySelectorAll("button")].find((b) => /Run login test/i.test(b.textContent))?.click());
  await new Promise((r) => setTimeout(r, 3000));
  const rows = await target.evaluate(() =>
    [...document.querySelectorAll("div")].filter((d) => d.style.gridTemplateColumns).map((d) => [...d.children].map((c) => c.textContent).join(" = ")),
  );
  console.log(`\n### ${context}`);
  rows.forEach((r) => console.log("  " + r));
  await page.close();
}

await run("top-level");
await run("iframe");
await browser.close();
host.close();
