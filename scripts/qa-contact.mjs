/**
 * Verify the contact form's native browser POST without sending a real message
 * to FormSubmit. A site owner must still activate the inbox and test delivery.
 * Usage: BASE_URL=http://localhost:3000 npm run qa:contact
 */
import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const BASE = (process.env.BASE_URL ?? "http://localhost:3100").replace(/\/$/, "");
const inbox = "hello.giftheritagenp@gmail.com";
const browser = await puppeteer.launch({
  args: chromium.args,
  executablePath: await chromium.executablePath(),
  headless: true,
});

try {
  const page = await browser.newPage();
  await page.setJavaScriptEnabled(false);
  await page.setViewport({ width: 390, height: 900 });
  await page.goto(`${BASE}/contact`, { waitUntil: "networkidle2" });

  const form = await page.$("main form");
  assert.ok(form, "Contact page has a server-rendered form without JavaScript");
  assert.equal(await page.$eval("main form", (element) => element.action),
    `https://formsubmit.co/${inbox}`);
  assert.equal(await page.$eval("main form", (element) => element.method), "post");

  // Browser validation must stop blank/invalid addresses before a request.
  await page.click('main button[type="submit"]');
  assert.equal(new URL(page.url()).pathname, "/contact");
  assert.equal(await page.$eval("main form", (element) => element.checkValidity()), false);
  await page.type("#contact-name", "Contact QA");
  await page.type("#contact-email", "not-an-email");
  await page.select("#contact-subject", "Gift advice");
  await page.type("#contact-message", "Could you suggest a handmade gift for a friend?");
  assert.equal(await page.$eval("main form", (element) => element.checkValidity()), false);
  await page.$eval("#contact-email", (element) => { element.value = "qa.sender@example.com"; });
  assert.equal(await page.$eval("main form", (element) => element.checkValidity()), true);

  await page.setRequestInterception(true);
  const outbound = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("No FormSubmit request was made")), 15000);
    page.on("request", (request) => {
      if (request.url().startsWith("https://formsubmit.co/")) {
        const captured = { url: request.url(), method: request.method(), body: request.postData() };
        void request.abort("blockedbyclient").catch(() => {}); // Never contact the third party in QA.
        clearTimeout(timer);
        resolve(captured);
      } else {
        void request.continue().catch(() => {});
      }
    });
  });

  await page.click('main button[type="submit"]');
  const request = await outbound;
  assert.equal(request.url, `https://formsubmit.co/${inbox}`);
  assert.equal(request.method, "POST");
  const body = new URLSearchParams(request.body);
  assert.equal(body.get("name"), "Contact QA");
  assert.equal(body.get("email"), "qa.sender@example.com");
  assert.equal(body.get("subject"), "Gift advice");
  assert.equal(body.get("message"), "Could you suggest a handmade gift for a friend?");
  assert.equal(body.get("_subject"), "New contact enquiry — Gift Heritage Nepal");
  assert.equal(body.get("_template"), "table");
  assert.equal(body.get("_honey"), "");
  assert.equal(body.get("_captcha"), null); // Keep the provider's default reCAPTCHA.

  console.log("✓ Native contact form validates fields and POSTs the correct payload (intercepted; no email sent).");
} finally {
  await browser.close();
}
