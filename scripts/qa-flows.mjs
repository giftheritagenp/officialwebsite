/**
 * Interaction QA — the things a screenshot cannot show.
 *   cart: quick add from a card → header badge → /bag qty → remove → persistence
 *   mobile menu: opens, Esc closes, focus returns, scroll locks
 *   new arrivals: 1+4 layout at desktop and phone, all five in the shop edit
 *   product cards: shared Shop/Collection/Occasions heights, padded Bestsellers on phones/tablets
 *   policies and contact: distinct legal copy, footer route and native FormSubmit fields
 *   category tiles: Candles full width, Bowls/Soaps and Lights/Apparel in mobile pairs
 *   collection landings: routes, hero, category-only Shop cards, responsive labels
 *   coming soon: global chrome on both category URLs, strip imagery, leftward loop, reduced motion
 *   Instagram: desktop image grid, mobile looping slider, pause and reduced-motion swipe
 *   marquee: exact copy, equal groups, leftward motion, reduced-motion pause
 *   links: every internal href on every route resolves (no 404s, no "#")
 *
 * Usage: BASE_URL=http://localhost:3100 node scripts/qa-flows.mjs
 */
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const BASE = (process.env.BASE_URL ?? "http://localhost:3100").replace(/\/$/, "");
const results = [];
const check = (name, pass, detail = "") => {
  results.push({ name, pass, detail });
  console.log(`${pass ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`);
};

const browser = await puppeteer.launch({
  args: chromium.args,
  executablePath: await chromium.executablePath(),
  headless: true,
});
const page = await browser.newPage();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- cart ---------- */
await page.setViewport({ width: 1440, height: 900 });
await page.goto(`${BASE}/shop`, { waitUntil: "networkidle2" });
await page.evaluate(() => localStorage.removeItem("batch.cart.v1"));
await page.reload({ waitUntil: "networkidle2" });

const badgeBefore = await page.$eval('[class*="bagCount"]', (e) => e.textContent.trim());
check("cart starts empty", badgeBefore === "(0)", badgeBefore);

// hover the first card so its quick-add bar is interactive, then click it
await page.hover('article [class*="mediaWrap"]');
await wait(450);
await page.evaluate(() => {
  const btn = document.querySelector('article button[class*="bar"]');
  btn?.click();
});
await wait(400);
const badgeAfter = await page.$eval('[class*="bagCount"]', (e) => e.textContent.trim());
check("quick add updates header badge", badgeAfter === "(1)", badgeAfter);

await page.goto(`${BASE}/bag`, { waitUntil: "networkidle2" });
const lines = await page.$$eval("li[class*='line']", (els) => els.length);
check("bag renders the line", lines === 1, `${lines} line(s)`);

const subtotal = await page.$$eval('[class*="summary"] [class*="row"]', (rows) =>
  rows.map((r) => r.textContent.trim())
);
check("bag shows a subtotal", /Rs\s?[\d,]/.test(subtotal.join(" ")), subtotal[0] ?? "");

await page.evaluate(() => {
  const plus = [...document.querySelectorAll("button")].find((b) =>
    /increase quantity/i.test(b.getAttribute("aria-label") ?? "")
  );
  plus?.click();
});
await wait(350);
const qty = await page.evaluate(() => document.body.innerText.match(/£(\d+)/)?.[0] ?? "");
const badgeQty = await page.$eval('[class*="bagCount"]', (e) => e.textContent.trim());
check("quantity increments", badgeQty === "(2)", badgeQty);

await page.reload({ waitUntil: "networkidle2" });
const persisted = await page.$eval('[class*="bagCount"]', (e) => e.textContent.trim());
check("cart persists across reload", persisted === "(2)", persisted);

await page.evaluate(() => {
  const rm = [...document.querySelectorAll("button")].find((b) => /^remove$/i.test(b.textContent.trim()));
  rm?.click();
});
await wait(350);
const emptied = await page.evaluate(() => document.body.innerText.includes("Your bag is empty"));
check("remove empties the bag", emptied, qty);

/* ---------- mobile menu ---------- */
await page.setViewport({ width: 360, height: 780 });
await page.goto(`${BASE}/collection`, { waitUntil: "networkidle2" });
await page.click('button[aria-label="Open menu"]');
await wait(400);
const menuOpen = await page.$('[role="dialog"]');
check("mobile menu opens on an inner page", !!menuOpen);
const mobileLinks = await page.$$eval('[role="dialog"] a', (links) =>
  links.map((link) => link.getAttribute("href"))
);
check("mobile header omits Help but retains the other menu links", JSON.stringify(mobileLinks) ===
  JSON.stringify(["/shop", "/collection", "/occasions", "/journal", "/bag"]),
  mobileLinks.join(", "));

const locked = await page.evaluate(() => getComputedStyle(document.body).overflow);
check("background scroll locks", locked === "hidden", locked);

await page.keyboard.press("Escape");
await wait(400);
const closed = await page.evaluate(() => !document.querySelector('[role="dialog"]'));
const focusBack = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
check("Escape closes the menu", closed);
check("focus returns to the trigger", /menu/i.test(focusBack ?? ""), focusBack ?? "");

/* ---------- grouped Collection / Occasions and flat Shop views ---------- */
for (const [route, label] of [["/collection", "collections"], ["/occasions", "occasions"]]) {
  await page.goto(BASE + route, { waitUntil: "networkidle2" });
  const overview = await page.evaluate(() => {
    const groups = [...document.querySelectorAll('main section[class*="groupSection"]')];
    const cards = [...document.querySelectorAll('main article[data-variant="grid"]')];
    return {
      titles: groups.map((group) => group.querySelector("h2")?.textContent?.trim()),
      cards: cards.map((article) => ({
        href: article.querySelector('a[href^="/shop/"]')?.getAttribute("href"),
        price: article.querySelector('span[class*="price"]')?.textContent?.trim(),
        framed: article.dataset.framed === "true" &&
          getComputedStyle(article).borderColor === "rgb(76, 92, 104)",
        imageHeight: article.querySelector('a[class*="media"]').getBoundingClientRect().height,
        padding: getComputedStyle(article).padding,
        infoPadding: getComputedStyle(article.querySelector('div[class*="info"]')).padding,
      })),
      nav: [...document.querySelectorAll('main nav[class*="chips"] a')].map((link) => ({
        href: link.getAttribute("href"), title: link.textContent?.trim(),
      })),
      selected: document.querySelector('main nav a[aria-current="page"]')?.textContent?.trim(),
    };
  });
  check(`${route} separates products under clearly titled backend sections`,
    overview.titles.length === overview.nav.length - 1 &&
    overview.titles.every((title, i) => title === overview.nav[i + 1].title) &&
    overview.selected === `All ${label}` &&
    overview.cards.every((card) => card.href?.startsWith("/shop/") &&
      /^Rs [\d,]+$/.test(card.price ?? "") && card.framed &&
      card.imageHeight === 225 && card.padding === "10px" &&
      card.infoPadding === "14px 14px 18px"),
    `${overview.titles.join(", ")} (${overview.cards.length} cards)`);
  const first = overview.nav[1];
  if (first) {
    await page.click(`main nav a[href="${first.href}"]`);
    await page.waitForFunction((title) =>
      document.querySelectorAll('main section[class*="groupSection"]').length === 1 &&
      document.querySelector('main section[class*="groupSection"] h2')?.textContent?.trim() === title,
      {}, first.title);
    check(`${route} navigation focuses one backend group`,
      (await page.$eval('main nav a[aria-current="page"]', (link) => link.textContent.trim())) === first.title);
  }
}

await page.goto(`${BASE}/shop`, { waitUntil: "networkidle2" });
await page.click('main a[href="/shop?category=lighting"]');
await page.waitForFunction(() => document.querySelectorAll('main article[data-variant="grid"]').length === 1);
check("Shop Lights filter still works on click", (await page.$eval('main a[aria-current="page"]',
  (link) => link.textContent.trim())) === "Lights");

await page.setViewport({ width: 1440, height: 900 });
await page.goto(`${BASE}/collection`, { waitUntil: "networkidle2" });
const desktopLeft = await page.$$eval('nav[aria-label="Primary"] > ul:first-of-type a', (links) =>
  links.map((link) => link.getAttribute("href"))
);
const desktopRight = await page.$$eval('nav[aria-label="Primary"] > ul:last-of-type a', (links) =>
  links.map((link) => link.getAttribute("href"))
);
check("desktop header shows Shop, Collection, Occasions and Journal without Help",
  JSON.stringify(desktopLeft) === JSON.stringify(["/shop", "/collection", "/occasions", "/journal"]),
  desktopLeft.join(", "));
check("Bag is the only desktop header link on the right",
  JSON.stringify(desktopRight) === JSON.stringify(["/bag"]), desktopRight.join(", "));
const footerHelp = await page.$$eval('footer nav[aria-label="Help"] a', (links) =>
  links.map((link) => link.getAttribute("href"))
);
check("Help, Contact and About stay in the footer, without a dead Size guide link",
  JSON.stringify(footerHelp) === JSON.stringify(["/help", "/contact", "/help#shipping"]) &&
  Boolean(await page.$('footer nav[aria-label="Brand"] a[href="/about"]')),
  footerHelp.join(", "));
const officialEmail = "hello.giftheritagenp@gmail.com";
const footerContact = await page.$eval('footer nav[aria-label="Studio"] a[href^="mailto:"]',
  (link) => ({ text: link.textContent?.trim(), href: link.getAttribute("href") }));
check("footer displays the official email and opens a matching mailto link",
  footerContact.text === officialEmail && footerContact.href === `mailto:${officialEmail}`,
  JSON.stringify(footerContact));
const footerInstagram = await page.$eval('footer nav[aria-label="Follow"] a', (link) => ({
  href: link.getAttribute("href"),
  target: link.getAttribute("target"),
  rel: link.getAttribute("rel"),
}));
check("footer Instagram link opens the brand profile",
  footerInstagram.href === "https://www.instagram.com/giftheritagenepal/" &&
  footerInstagram.target === "_blank" && footerInstagram.rel?.includes("noopener"));
const footerColumns = await page.$$eval('footer nav[aria-label]', (columns) =>
  columns.map((column) => ({
    title: column.getAttribute("aria-label"),
    links: [...column.querySelectorAll("a")].map((link) => ({
      label: link.textContent?.replace(/↗$/, "").trim(),
      href: link.getAttribute("href"),
      target: link.getAttribute("target"),
      rel: link.getAttribute("rel"),
    })),
  })));
check("footer Shop, Brand, Help and Follow links match the requested order and destinations",
  JSON.stringify(footerColumns.slice(0, 4).map(({ title, links }) => ({
    title, links: links.map(({ label, href }) => [label, href]),
  }))) === JSON.stringify([
    { title: "Shop", links: [["All Products", "/shop"], ["Collection", "/collection"],
      ["Occasions", "/occasions"], ["New Arrivals", "/shop?filter=new"]] },
    { title: "Brand", links: [["About", "/about"], ["Journal", "/journal"]] },
    { title: "Help", links: [["Help & FAQ", "/help"], ["Contact", "/contact"],
      ["Shipping & Returns", "/help#shipping"]] },
    { title: "Follow", links: [
      ["Instagram", "https://www.instagram.com/giftheritagenepal/"],
      ["Facebook", "https://www.facebook.com/giftheritagenp/"],
      ["Tiktok", "https://www.tiktok.com/@giftheritagenepal"],
      ["Whatsapp", "https://wa.me/+977976-9686192"],
    ] },
  ]));
check("footer social links open safely in a new tab and Studio stays unchanged",
  footerColumns[3].links.every(({ target, rel }) =>
    target === "_blank" && rel?.includes("noopener") && rel?.includes("noreferrer")) &&
  JSON.stringify(footerColumns[4]) === JSON.stringify({
    title: "Studio", links: [
      { label: "Bhaktapur, Nepal", href: "/about", target: null, rel: null },
      { label: officialEmail, href: `mailto:${officialEmail}`, target: null, rel: null },
    ],
  }));
await page.click('footer nav[aria-label="Help"] a[href="/help"]');
await page.waitForFunction(() => location.pathname === "/help");
check("footer Help link still opens the Help page", new URL(page.url()).pathname === "/help");
const helpSections = await page.$$eval('main section[id]', (sections) =>
  sections.map((section) => [section.id, section.querySelector("h2")?.textContent?.trim()]));
check("Help page has Shipping & returns and Contact, no Size guide or table",
  JSON.stringify(helpSections) === JSON.stringify([["shipping", "Shipping & returns"], ["contact", "Contact"]]) &&
  (await page.$$("main table")).length === 0, JSON.stringify(helpSections));
const helpContact = await page.$eval('main section[id="contact"]', (section) => section.textContent ?? "");
check("Help contact copy includes the official email and opens the separate contact page",
  helpContact.includes(officialEmail) &&
  Boolean(await page.$('main section#contact a[href="/contact"]')));

for (const [slug, heading, required, excluded] of [
  ["privacy", "Privacy policy", ["FormSubmit", "receipt", "browser"], ["Cash on delivery", "demonstration storefront"]],
  ["terms", "Terms & conditions", ["cash on delivery", "Rs 5,000", "seven days"], ["FormSubmit", "demonstration storefront"]],
]) {
  await page.goto(`${BASE}/legal/${slug}`, { waitUntil: "networkidle2" });
  const policy = await page.$eval("main", (main) => ({
    heading: main.querySelector("h1")?.textContent?.trim(),
    sections: main.querySelectorAll("h2").length,
    copy: main.textContent ?? "",
    contact: main.querySelector('a[href^="mailto:"]')?.getAttribute("href"),
  }));
  check(`${heading} has its own concise, relevant policy at /legal/${slug}`,
    policy.heading === heading && policy.sections === 3 && policy.copy.length < 2400 &&
    required.every((text) => policy.copy.toLowerCase().includes(text.toLowerCase())) &&
    excluded.every((text) => !policy.copy.toLowerCase().includes(text.toLowerCase())) &&
    policy.contact === `mailto:${officialEmail}`);
}

// The giant footer wordmark overhangs its line box; test real clicks rather
// than just hrefs so it cannot cover Privacy or Terms on narrow screens.
for (const width of [320, 390, 600, 810, 1440]) {
  await page.setViewport({ width, height: 900 });
  await page.goto(`${BASE}/legal/terms`, { waitUntil: "networkidle2" });
  const legalLinks = await page.$$eval('footer ul[class*="legal"] a', (links) =>
    links.map((link) => [link.textContent?.trim(), link.getAttribute("href")]));
  await page.click('footer a[href="/legal/privacy"]');
  await page.waitForFunction(() => location.pathname === "/legal/privacy");
  const privacyTitle = await page.$eval("main h1", (heading) => heading.textContent?.trim());
  await page.click('footer a[href="/legal/terms"]');
  await page.waitForFunction(() => location.pathname === "/legal/terms");
  const termsTitle = await page.$eval("main h1", (heading) => heading.textContent?.trim());
  check(`Footer Privacy and Terms links open the respective policies at ${width}px`,
    JSON.stringify(legalLinks) === JSON.stringify([
      ["Privacy", "/legal/privacy"], ["Terms", "/legal/terms"],
    ]) && privacyTitle === "Privacy policy" && termsTitle === "Terms & conditions");
  await page.click('footer a[class*="wordmark"]');
  await page.waitForFunction(() => location.pathname === "/");
  check(`Footer wordmark still links home at ${width}px`, new URL(page.url()).pathname === "/");
}
await page.setViewport({ width: 1440, height: 900 });

await page.goto(`${BASE}/contact`, { waitUntil: "networkidle2" });
const contactForm = await page.$eval("main form", (form) => ({
  action: form.getAttribute("action"),
  method: form.method,
  fields: ["name", "email", "subject", "message"].map((name) => {
    const field = form.elements.namedItem(name);
    return Boolean(field && field.required && field.labels?.length === 1);
  }),
  emailType: form.elements.namedItem("email")?.type,
  subject: form.querySelector('input[name="_subject"]')?.value,
  template: form.querySelector('input[name="_template"]')?.value,
  honey: form.querySelector('input[name="_honey"]')?.value,
  honeyHidden: form.querySelector('input[name="_honey"]')?.getClientRects().length === 0,
  captchaOn: form.querySelector('input[name="_captcha"]')?.value !== "false",
  emptyInvalid: !form.checkValidity(),
  privacyLink: form.querySelector('a[href="/legal/privacy"]')?.getAttribute("href"),
}));
check("Contact uses a valid native FormSubmit POST with required labelled fields and spam safeguards",
  contactForm.action === `https://formsubmit.co/${officialEmail}` &&
  contactForm.method === "post" && contactForm.fields.every(Boolean) &&
  contactForm.emailType === "email" && contactForm.subject?.includes("Gift Heritage Nepal") &&
  contactForm.template === "table" && contactForm.honey === "" &&
  contactForm.honeyHidden && contactForm.captchaOn && contactForm.emptyInvalid &&
  contactForm.privacyLink === "/legal/privacy", JSON.stringify(contactForm));
await page.goto(`${BASE}/diag`, { waitUntil: "networkidle2" });
const diagLogin = await page.evaluate(() => ({
  email: document.querySelector('#diag-admin-email')?.value,
  emailEditable: !document.querySelector('#diag-admin-email')?.readOnly,
  passwordBlank: document.querySelector('#diag-admin-password')?.value === "",
  submitDisabled: document.querySelector('form button[type="submit"]')?.disabled,
}));
check("diagnostics accepts existing admin credentials and defaults to the official address",
  diagLogin.email === officialEmail && diagLogin.emailEditable &&
  diagLogin.passwordBlank && diagLogin.submitDisabled);
await page.goto(`${BASE}/shop/heritage-heavyweight-tee`, { waitUntil: "networkidle2" });
const apparelHelp = await page.evaluate(() => ({
  sizeChoices: document.querySelectorAll('main [role="group"] button').length,
  sizingLink: document.querySelector('main [class*="sizesHead"] a[href="/help#contact"]')?.textContent?.trim(),
  shippingLink: document.querySelector('main a[href="/help#shipping"]')?.textContent?.trim(),
  deadLink: Boolean(document.querySelector('a[href="/help#sizing"]')),
}));
check("apparel retains sizes and links to the remaining Help sections",
  apparelHelp.sizeChoices === 6 && apparelHelp.sizingLink === "Ask about sizing" &&
  apparelHelp.shippingLink === "Shipping details" && !apparelHelp.deadLink,
  JSON.stringify(apparelHelp));

/* ---------- homepage hero benefits ---------- */
await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
const heroActions = await page.$$('main section[aria-label="Hero"] div[class*="actions"] > a');
check("homepage hero has two CTA buttons", heroActions.length === 2);
for (const [index, action] of heroActions.entries()) {
  await action.hover();
  await new Promise((resolve) => setTimeout(resolve, 500));
  const color = await action.$eval('span[class*="labelGhost"]', (label) => getComputedStyle(label).color);
  check(`homepage hero CTA ${index + 1} has white hover text`, color === "rgb(255, 255, 255)", color);
}
const heroBenefits = await page.$$eval('main section[aria-label="Hero"] ul[class*="meta"] > li',
  (items) => items.map((item) => ({
    index: item.querySelector('span[class*="metaIndex"]')?.textContent?.trim(),
    title: item.querySelector('strong[class*="metaHeading"]')?.textContent?.trim(),
    description: item.querySelector('span[class*="metaDescription"]')?.textContent?.trim(),
  })));
check("homepage hero shows all four requested service benefits",
  JSON.stringify(heroBenefits) === JSON.stringify([
    { index: "01", title: "Fast Delivery", description: "Delivery within 2 business days" },
    { index: "02", title: "Cash on Delivery Available", description: "Pay when your order arrives at your door" },
    { index: "03", title: "100% Genuine Products", description: "Authentic items, quality checked before dispatch" },
    { index: "04", title: "Dedicated Support", description: "Reach us anytime via call, WhatsApp, or email" },
  ]), JSON.stringify(heroBenefits));

/* ---------- shared product card styling ---------- */
const cardAppearance = (card) => {
  const style = getComputedStyle(card);
  const media = card.querySelector('a[class*="media"]');
  const info = card.querySelector('div[class*="info"]');
  const meta = card.querySelector('span[class*="meta"]');
  return {
    framed: card.dataset.framed,
    borderColor: style.borderColor,
    borderWidth: style.borderWidth,
    borderStyle: style.borderStyle,
    background: style.backgroundColor,
    padding: style.padding,
    imageHeight: Math.round(media.getBoundingClientRect().height),
    infoPadding: getComputedStyle(info).padding,
    metaColor: getComputedStyle(meta).color,
  };
};
const cardFrames = (cards) => cards.map((card) => {
  const price = card.querySelector('span[class*="price"]')?.getBoundingClientRect();
  const bounds = card.getBoundingClientRect();
  return {
    href: card.querySelector('a[class*="media"]')?.getAttribute("href"),
    framed: card.dataset.framed,
    borderColor: getComputedStyle(card).borderColor,
    padding: getComputedStyle(card).padding,
    infoPadding: getComputedStyle(card.querySelector('div[class*="info"]')).padding,
    height: bounds.height,
    imageHeight: card.querySelector('a[class*="media"]').getBoundingClientRect().height,
    priceFits: Boolean(price && price.height < 20 &&
      price.left >= bounds.left && price.right <= bounds.right),
  };
});
for (const width of [1440, 810, 809, 768, 600, 599, 458, 390, 360, 320]) {
  await page.setViewport({ width, height: 900 });
  await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
  const bestsellerCard = await page.$eval(
    'section[aria-label="Bestsellers"] article[data-variant="grid"]', cardAppearance);
  const bestsellerLinks = await page.$$eval(
    'section[aria-label="Bestsellers"] article[data-variant="grid"] a[class*="name"]',
    (links) => links.map((link) => link.getAttribute("href")));
  check(`Bestsellers shows only eight distinct products at ${width}px`,
    bestsellerLinks.length === 8 && new Set(bestsellerLinks).size === 8 &&
    bestsellerLinks.every((href) => href?.startsWith("/shop/")));
  const mobileBestsellers = width <= 809 ? await page.$eval(
    'section[aria-label="Bestsellers"] [class*="grid"]', (grid) => {
      const cards = [...grid.querySelectorAll('article[data-variant="grid"]')];
      const first = cards[0];
      const second = cards[1];
      const media = first.querySelector('a[class*="media"]');
      const title = first.querySelector('a[class*="name"]');
      const price = first.querySelector('span[class*="price"]');
      const category = first.querySelector('span[class*="meta"]');
      const columns = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
      const box = (el) => el.getBoundingClientRect();
      return {
        columns,
        gap: getComputedStyle(grid).gap,
        background: getComputedStyle(grid.closest("section")).backgroundColor,
        allOutlines: cards.every((card) => getComputedStyle(card).borderWidth === "1px"),
        noScrolling: grid.scrollWidth <= grid.clientWidth + 1 &&
          document.documentElement.scrollWidth <= innerWidth + 1,
        allProducts: cards.length >= 4 && cards.every((card) =>
          card.querySelector('a[class*="name"]')?.getAttribute("href")?.startsWith("/shop/") &&
          card.querySelector('span[class*="price"]')?.textContent?.trim().startsWith("Rs ")),
        rows: Math.abs(box(first).top - box(second).top) < 1 &&
          box(cards[columns]).top >= box(first).bottom + 27,
        imageRatio: box(media).width / box(media).height,
        allPadded: cards.every((card) => {
          const image = box(card.querySelector('a[class*="media"]'));
          const frame = box(card);
          return getComputedStyle(card).padding === "10px" &&
            getComputedStyle(card).backgroundColor === "rgb(255, 255, 255)" &&
            getComputedStyle(card.querySelector('div[class*="info"]')).padding === "14px 14px 18px" &&
            image.left >= frame.left + 10 && image.right <= frame.right - 10 &&
            image.top >= frame.top + 10;
        }),
        contentAligned: Math.abs(box(title).left - box(media).left - 14) < 1 &&
          box(title).top >= box(media).bottom + 13 &&
          box(price).top >= box(title).bottom && box(category).top >= box(price).bottom,
        textFits: cards.every((card) => {
          const frame = box(card);
          const name = card.querySelector('a[class*="name"]');
          const image = box(card.querySelector('a[class*="media"]'));
          const pieces = [name, card.querySelector('span[class*="price"]'),
            card.querySelector('span[class*="meta"]')].filter((el) => el.textContent.trim());
          return card.scrollWidth <= card.clientWidth + 1 &&
            name.scrollHeight <= name.clientHeight + 1 &&
            pieces.every((el) => {
              const rect = box(el);
              return rect.left >= frame.left + 20 && rect.right <= frame.right - 20 &&
                rect.top >= image.bottom && rect.bottom <= frame.bottom - 10;
            });
        }),
        featuredHidden: cards.every((card) => {
          const badge = card.querySelector('span[class*="badge"]');
          return !badge || getComputedStyle(badge).display === "none";
        }),
        conceptsVisible: cards.every((card) => {
          const badge = card.querySelector('span[class*="conceptBadge"]');
          if (!badge) return true;
          const image = box(card.querySelector('a[class*="media"]'));
          const label = box(badge);
          return getComputedStyle(badge).display !== "none" &&
            label.left >= image.left && label.right <= image.right &&
            label.top >= image.top && label.bottom <= image.bottom;
        }),
      };
    }) : null;
  await page.goto(`${BASE}/shop`, { waitUntil: "networkidle2" });
  const shopCard = await page.$eval('main article[data-variant="grid"]', cardAppearance);
  const shopFrames = await page.$$eval('main article[data-variant="grid"]', cardFrames);
  if (width >= 810) {
    check(`Bestsellers keeps the requested #4c5c68 border at ${width}px`,
      bestsellerCard.borderColor === "rgb(76, 92, 104)" && bestsellerCard.borderWidth === "1px");
    check(`Shop cards match desktop Bestsellers styling at ${width}px`,
      JSON.stringify(shopCard) === JSON.stringify(bestsellerCard) &&
      shopFrames.length === 16 && shopFrames.every((card) =>
        card.framed === "true" && card.borderColor === "rgb(76, 92, 104)"),
      JSON.stringify(shopCard));
  } else {
    check(`Bestsellers keeps padded, unclipped editorial cards at ${width}px`,
      mobileBestsellers.columns === (width >= 600 ? 3 : 2) &&
      mobileBestsellers.gap === (width >= 600 ? "32px 12px" : "28px 8px") &&
      mobileBestsellers.background === "rgb(241, 239, 234)" &&
      mobileBestsellers.allOutlines && bestsellerCard.borderWidth === "1px" &&
      bestsellerCard.borderStyle === "solid" &&
      bestsellerCard.borderColor === "rgb(76, 92, 104)" &&
      bestsellerCard.padding === shopCard.padding &&
      bestsellerCard.background === shopCard.background &&
      bestsellerCard.infoPadding === shopCard.infoPadding &&
      mobileBestsellers.allPadded &&
      Math.abs(mobileBestsellers.imageRatio - 4 / 5) < 0.01 &&
      mobileBestsellers.rows && mobileBestsellers.noScrolling &&
      mobileBestsellers.contentAligned && mobileBestsellers.textFits,
      JSON.stringify(mobileBestsellers));
    check(`Bestsellers preserves product links and concept labels at ${width}px`,
      mobileBestsellers.allProducts && mobileBestsellers.featuredHidden &&
      mobileBestsellers.conceptsVisible);
    check(`Shop cards stay framed at ${width}px`,
      shopFrames.length === 16 && shopFrames.every((card) =>
        card.framed === "true" && card.borderColor === "rgb(76, 92, 104)") &&
      shopCard.padding === "10px" && shopCard.imageHeight === (width < 600 ? 225 : 425) &&
      shopCard.infoPadding === "14px 14px 18px", JSON.stringify(shopCard));
    if (width < 600) {
      check(`Phone catalogue cards retain Shop's 35% shorter photos at ${width}px`,
        shopFrames.every((card) => card.imageHeight === 225 &&
          Math.abs(card.height / (card.height + 200) - 0.65) < 0.012),
        shopFrames.slice(0, 4).map((card) => card.height).join(", "));
    }
  }
  check(`Shop prices stay on one line within their cards at ${width}px`,
    shopFrames.every((card) => card.priceFits));
  const badges = await page.$eval('main article[data-variant="grid"][data-featured="true"]', (card) => {
    const featured = card.querySelector('span[class*="badge"]')?.getBoundingClientRect();
    const concept = card.querySelector('span[class*="conceptBadge"]')?.getBoundingClientRect();
    const bounds = card.getBoundingClientRect();
    return {
      separate: Boolean(featured && concept &&
        (featured.right <= concept.left || concept.right <= featured.left ||
         featured.bottom <= concept.top || concept.bottom <= featured.top)),
      contained: Boolean(concept && concept.left >= bounds.left && concept.right <= bounds.right),
    };
  });
  check(`Featured and illustrative-concept labels stay separate at ${width}px`,
    badges.separate && badges.contained, JSON.stringify(badges));

  // Group membership now comes from Payload, not the flat Shop list. Keep
  // the shared card frame and image height while allowing longer CMS titles.
  for (const route of ["/collection", "/occasions"]) {
    await page.goto(`${BASE}${route}`, { waitUntil: "networkidle2" });
    const otherFrames = await page.$$eval('main article[data-variant="grid"]', cardFrames);
    check(`${route} grouped cards keep Shop's sizing at ${width}px`,
      otherFrames.every((card) => card.framed === "true" &&
        card.borderColor === shopFrames[0].borderColor &&
        card.padding === shopFrames[0].padding &&
        card.infoPadding === shopFrames[0].infoPadding &&
        card.imageHeight === (width < 600 ? 225 : 425) && card.priceFits) &&
      (await page.$$('main section[class*="groupSection"]')).length > 0,
      `${otherFrames.length} assigned products`);
  }
}
await page.setViewport({ width: 390, height: 900 });
await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
const bestsellerHref = await page.$eval('section[aria-label="Bestsellers"] article a[class*="media"]',
  (link) => link.getAttribute("href"));
await page.click('section[aria-label="Bestsellers"] article a[class*="media"]');
await page.waitForFunction((href) => location.pathname === href, {}, bestsellerHref);
check("mobile Bestsellers photo opens its product page",
  new URL(page.url()).pathname === bestsellerHref, bestsellerHref);

/* ---------- collection category landings ---------- */
const categoryLandings = [
  { slug: "candles", name: "Candles", image: "/images/glass-candle-trio.jpg", concept: true,
    products: ["himalayan-cedar-candle", "rose-oud-candle", "everest-candle-trio"] },
  { slug: "soaps", name: "Soaps", image: "/images/soap-box.jpg", concept: false,
    products: ["neem-turmeric-soap", "himalayan-rose-soap", "soap-gift-trio"] },
  { slug: "bowls-jars", name: "Bowls & Jars", image: "/images/premium-serving-bowl.jpg", concept: true,
    products: ["premium-serving-bowl", "premium-candle-jar", "aesthetic-gift-bowls"] },
];
const expectedCategoryLinks = [
  "/collections/candles", "/collections/bowls-jars", "/collections/soaps",
  "/collections/lights", "/collections/apparel",
];
await page.goto(`${BASE}/collection`, { waitUntil: "networkidle2" });
const categoryChips = await page.$$eval('main nav[aria-label="Browse collections"] a', (links) =>
  links.slice(1).map((link) => ({ title: link.textContent?.trim(), href: link.getAttribute("href") })));
check("Collection index links to its own backend-driven sections",
  categoryChips.length > 0 && categoryChips.every((chip) =>
    chip.href?.startsWith("/collection?category=") && chip.title),
  categoryChips.map((chip) => chip.title).join(", "));
await page.click(`main nav[aria-label="Browse collections"] a[href="${categoryChips[0].href}"]`);
await page.waitForFunction((title) =>
  document.querySelectorAll('main section[class*="groupSection"]').length === 1 &&
  document.querySelector('main section[class*="groupSection"] h2')?.textContent?.trim() === title,
  {}, categoryChips[0].title);
check("Collection category chip opens its focused section",
  (await page.$eval('main section[class*="groupSection"] h2', (heading) => heading.textContent.trim())) === categoryChips[0].title);
await page.goto(`${BASE}/collections/lights`, { waitUntil: "networkidle2" });
check("Dedicated Lights category route still shows Coming Soon",
  (await page.$eval("main h1", (heading) => heading.textContent.trim())) === "Coming Soon");
await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
const homeCategories = await page.$$eval('section[aria-label="Find your fit"] a[class*="card"]',
  (links) => links.map((link) => link.getAttribute("href")));
check("homepage category tiles reach the same collection destinations",
  JSON.stringify(homeCategories) === JSON.stringify(expectedCategoryLinks), homeCategories.join(", "));
for (const width of [1440, 810, 809, 768, 600, 599, 390, 320]) {
  await page.setViewport({ width, height: 900 });
  await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
  const tileLayout = await page.$eval('section[aria-label="Find your fit"]', (section) => {
    const grid = section.querySelector('[class*="grid"]');
    const tiles = [...grid.querySelectorAll('a[class*="card"]')];
    const boxes = tiles.map((tile) => tile.getBoundingClientRect());
    const box = grid.getBoundingClientRect();
    const inside = (child, parent) => child.left >= parent.left - 1 &&
      child.right <= parent.right + 1 && child.top >= parent.top - 1 &&
      child.bottom <= parent.bottom + 1;
    const separated = (a, b) => a.right <= b.left + 1 || b.right <= a.left + 1 ||
      a.bottom <= b.top + 1 || b.bottom <= a.top + 1;
    const inRow = (left, right, above) => Math.abs(left.top - right.top) < 1 &&
      Math.abs(left.height - right.height) < 1 && left.right < right.left &&
      left.top >= above.bottom + 11;
    return {
      candleFullWidth: Math.abs(boxes[0].left - box.left) < 1 &&
        Math.abs(boxes[0].width - box.width) < 1,
      desktopLeadRow: boxes.slice(0, 3).every((rect) => Math.abs(rect.top - boxes[0].top) < 1),
      bowlsAndSoapsPaired: inRow(boxes[1], boxes[2], boxes[0]),
      lightsAndApparelPaired: inRow(boxes[3], boxes[4], boxes[2]),
      captionsFit: tiles.every((tile) => {
        const rect = tile.getBoundingClientRect();
        const title = tile.querySelector('[class*="cardTitle"]');
        const desc = tile.querySelector('[class*="cardDesc"]');
        const arrow = tile.querySelector('[class*="arrow"]');
        const badge = tile.querySelector('[class*="conceptBadge"]');
        return [title, desc, arrow, badge].filter(Boolean).every((child) =>
          inside(child.getBoundingClientRect(), rect)) &&
          [title, desc, badge].filter(Boolean).every((child) =>
            child.scrollWidth <= child.clientWidth + 1) &&
          separated(title.getBoundingClientRect(), arrow.getBoundingClientRect()) &&
          separated(desc.getBoundingClientRect(), arrow.getBoundingClientRect());
      }),
      conceptBadges: tiles.filter((tile) => tile.querySelector('[class*="conceptBadge"]')).length,
      pageWidth: document.documentElement.scrollWidth,
    };
  });
  check(`Find your gift matches its responsive card rows at ${width}px`,
    (width <= 809
      ? tileLayout.candleFullWidth && tileLayout.bowlsAndSoapsPaired
      : tileLayout.desktopLeadRow) &&
    tileLayout.lightsAndApparelPaired && tileLayout.captionsFit &&
    tileLayout.conceptBadges === 2 && tileLayout.pageWidth === width,
    JSON.stringify(tileLayout));
}

for (const width of [1440, 810, 390, 320]) {
  await page.setViewport({ width, height: 900 });
  await page.goto(`${BASE}/shop`, { waitUntil: "networkidle2" });
  const shopStyle = await page.$eval('main article[data-variant="grid"]', cardAppearance);

  for (const landing of categoryLandings) {
    await page.goto(`${BASE}/collections/${landing.slug}`, { waitUntil: "networkidle2" });
    const details = await page.evaluate(() => {
      const hero = document.querySelector('main section[aria-label$="collection hero"]');
      const title = hero?.querySelector("h1");
      const eyebrow = hero?.querySelector("p");
      const badge = hero?.querySelector('span[class*="conceptBadge"]');
      const photo = hero?.querySelector("img");
      const products = document.querySelector("main section#products");
      const eyebrowRange = document.createRange();
      if (eyebrow) eyebrowRange.selectNodeContents(eyebrow);
      const eyebrowBounds = eyebrowRange.getBoundingClientRect();
      const badgeBounds = badge?.getBoundingClientRect();
      const titleBounds = title?.getBoundingClientRect();
      const imageUrl = new URL(photo?.getAttribute("src") ?? "", location.href);
      return {
        title: title?.textContent?.trim(),
        titleVisible: Boolean(titleBounds && titleBounds.height > 0 &&
          titleBounds.top >= document.querySelector("header").getBoundingClientRect().bottom &&
          titleBounds.bottom <= hero.getBoundingClientRect().bottom &&
          getComputedStyle(title).visibility === "visible"),
        heroImage: imageUrl.searchParams.get("url") ?? imageUrl.pathname,
        imageLoaded: Boolean(photo?.complete && photo.naturalWidth > 0),
        metaCount: hero?.querySelectorAll("ul > li").length,
        action: hero?.querySelector('a[href="#products"]')?.getAttribute("href"),
        allCollections: hero?.querySelector('a[href="/collection"]')?.getAttribute("href"),
        badge: Boolean(badge),
        badgeSeparate: !badgeBounds || eyebrowBounds.bottom <= badgeBounds.top ||
          badgeBounds.bottom <= eyebrowBounds.top || eyebrowBounds.right <= badgeBounds.left ||
          badgeBounds.right <= eyebrowBounds.left,
        conceptNote: products?.querySelector('a[href="/help#contact"]')?.textContent?.trim(),
        slugs: [...(products?.querySelectorAll('article[data-variant="grid"]') ?? [])].map(
          (card) => card.querySelector('a[href^="/shop/"]')?.getAttribute("href")?.split("/").pop()),
        cardCount: products?.querySelectorAll('article[data-framed="true"]').length,
      };
    });
    const categoryStyle = await page.$eval('main section#products article[data-variant="grid"]', cardAppearance);
    check(`${landing.name} hero shows the right copy and image at ${width}px`,
      details.title === landing.name && details.titleVisible &&
      details.heroImage === landing.image && details.imageLoaded && details.metaCount === 4 &&
      details.action === "#products" && details.allCollections === "/collection",
      JSON.stringify(details));
    const { imageHeight: categoryImageHeight, ...categoryFrame } = categoryStyle;
    const { imageHeight: shopImageHeight, ...shopFrame } = shopStyle;
    check(`${landing.name} keeps its three framed products at ${width}px`,
      JSON.stringify(details.slugs) === JSON.stringify(landing.products) &&
      details.cardCount === 3 && JSON.stringify(categoryFrame) === JSON.stringify(shopFrame) &&
      categoryImageHeight === shopImageHeight &&
      categoryImageHeight === (width < 600 ? 225 : 425),
      JSON.stringify(details.slugs));
    check(`${landing.name} concept disclosure stays readable at ${width}px`,
      details.badge === landing.concept && details.badgeSeparate &&
      Boolean(details.conceptNote) === landing.concept);
  }
}
await page.setViewport({ width: 1440, height: 900 });
await page.goto(`${BASE}/collections/candles`, { waitUntil: "networkidle2" });
await page.click('main section[aria-label="Candles collection hero"] a[href="#products"]');
await page.waitForFunction(() => location.hash === "#products");
const productAnchor = await page.$eval('section#products h2', (heading) => {
  const rect = heading.getBoundingClientRect();
  return rect.top >= document.querySelector("header").getBoundingClientRect().bottom &&
    rect.top < innerHeight && rect.height > 0;
});
check("collection hero CTA scrolls to the visible product edit", productAnchor);
await page.goto(`${BASE}/collections/soaps`, { waitUntil: "networkidle2" });
await page.click('section#products article a[href="/shop/neem-turmeric-soap"]');
await page.waitForFunction(() => location.pathname === "/shop/neem-turmeric-soap");
check("collection product card opens its Shop product detail",
  (await page.$eval("main h1", (heading) => heading.textContent.trim())) === "Neem & Turmeric Soap");
await page.goto(`${BASE}/collections/candles`, { waitUntil: "networkidle2" });
await page.hover('section#products article [class*="mediaWrap"]');
await wait(450);
await page.click('section#products article button[class*="bar"]');
await wait(350);
check("collection card quick-add updates the shared bag",
  (await page.$eval('[class*="bagCount"]', (badge) => badge.textContent.trim())) === "(1)");
await page.goto(`${BASE}/bag`, { waitUntil: "networkidle2" });
check("collection quick-add adds the correct candle",
  (await page.$eval('li[class*="line"]', (line) => line.textContent)).includes("Himalayan Cedar Candle"));
await page.evaluate(() => {
  const remove = [...document.querySelectorAll("button")].find((button) =>
    /^remove$/i.test(button.textContent.trim()));
  remove?.click();
});
await wait(350);
/* ---------- two shared Coming Soon category pages ---------- */
for (const [width, height] of [[1568, 828], [1440, 900], [390, 844], [320, 780]]) {
  await page.setViewport({ width, height });
  for (const category of ["lights", "apparel"]) {
    const response = await page.goto(`${BASE}/collections/${category}`, { waitUntil: "networkidle2" });
    await page.evaluate(async () => document.fonts.ready);
    const teaser = await page.evaluate(() => {
      const region = document.querySelector('main [role="region"]');
      const track = region?.querySelector('[class*="track"]');
      const groups = [...(region?.querySelectorAll('[class*="group"]') ?? [])];
      const photos = groups.map((group) => [...group.querySelectorAll("img")].map((img) => {
        const url = new URL(img.getAttribute("src"), location.href);
        return url.searchParams.get("url") ?? url.pathname;
      }));
      const bounds = (el) => el?.getBoundingClientRect();
      const heading = document.querySelector("main h1");
      const brand = document.querySelector("main a[href='/collection']");
      const header = document.querySelector("body > header");
      const footer = document.querySelector("body > footer");
      const teaserPage = document.querySelector('main > div[class*="page"]');
      return {
        heading: heading?.textContent?.trim(),
        brand: brand?.textContent?.trim(),
        brandHref: brand?.getAttribute("href"),
        firstTop: bounds(groups[0]?.querySelector("img"))?.top,
        stripBottom: bounds(region)?.bottom,
        titleTop: bounds(heading)?.top,
        titleBottom: bounds(heading)?.bottom,
        titleCenter: (bounds(heading)?.left + bounds(heading)?.right) / 2,
        photoSets: photos,
        firstSetLoaded: [...(groups[0]?.querySelectorAll("img") ?? [])]
          .every((img) => img.complete && img.naturalWidth > 0 && Boolean(img.alt)),
        duplicateHidden: groups.slice(1).every((group) => group.getAttribute("aria-hidden") === "true"),
        groupWidths: groups.map((group) => group.getBoundingClientRect().width),
        animationName: track && getComputedStyle(track).animationName,
        pageBackground: teaserPage && getComputedStyle(teaserPage).backgroundColor,
        mainPadding: getComputedStyle(document.querySelector("main")).paddingTop,
        headerHeight: bounds(header)?.height,
        headerTop: bounds(header)?.top,
        headerFixed: header && getComputedStyle(header).position === "fixed",
        headerNav: Boolean(header?.querySelector('nav[aria-label="Primary"] a[href="/shop"]')),
        footerTop: bounds(footer)?.top,
        pageBottom: bounds(teaserPage)?.bottom,
        footerHelp: Boolean(footer?.querySelector('nav[aria-label="Help"] a[href="/help"]')),
        footerLegal: Boolean(footer?.querySelector('a[href="/legal/privacy"]')),
        headers: document.querySelectorAll("body > header").length,
        footers: document.querySelectorAll("body > footer").length,
        forms: document.querySelectorAll("main form").length,
        scrollWidth: document.documentElement.scrollWidth,
      };
    });
    const expectedImages = Array.from({ length: 5 }, (_, i) =>
      `/images/coming-soon/look-${String(i + 1).padStart(2, "0")}.jpg`);
    check(`${category} uses the global Header and Footer around Coming Soon at ${width}px`,
      [200, 304].includes(response.status()) && teaser.heading === "Coming Soon" &&
      teaser.brand === "Gift Heritage Nepal" && teaser.brandHref === "/collection" &&
      teaser.headers === 1 && teaser.footers === 1 && teaser.headerFixed &&
      teaser.headerTop === 0 && teaser.headerHeight === 88 && teaser.headerNav &&
      teaser.footerHelp && teaser.footerLegal &&
      teaser.mainPadding === "88px" && teaser.firstTop === teaser.headerHeight + 10 &&
      teaser.titleTop > height * 0.6 && teaser.titleTop > teaser.stripBottom &&
      teaser.titleBottom < height && Math.abs(teaser.titleCenter - width / 2) < 1 &&
      teaser.pageBackground === "rgb(255, 255, 255)" &&
      Math.abs(teaser.footerTop - teaser.pageBottom) < 1 &&
      teaser.forms === 0 && teaser.scrollWidth === width,
      `header ${teaser.headerHeight}px, strip y=${teaser.firstTop}–${Math.round(teaser.stripBottom)}, heading y=${Math.round(teaser.titleTop)}–${Math.round(teaser.titleBottom)}, footer y=${Math.round(teaser.footerTop)}`);
    check(`${category} slider repeats the five supplied photos seamlessly at ${width}px`,
      teaser.photoSets.length === 6 &&
      teaser.photoSets.every((set) => JSON.stringify(set) === JSON.stringify(expectedImages)) &&
      teaser.firstSetLoaded && teaser.duplicateHidden &&
      teaser.groupWidths.every((w) => Math.abs(w - teaser.groupWidths[0]) < 1) &&
      teaser.groupWidths[0] * 5 >= width && teaser.animationName !== "none",
      `groups=${teaser.photoSets.length}, loaded=${teaser.firstSetLoaded}, duplicate hidden=${teaser.duplicateHidden}`);
  }
}
await page.setViewport({ width: 390, height: 844 });
await page.goto(`${BASE}/collections/lights`, { waitUntil: "networkidle2" });
await page.click('body > header button[aria-label="Open menu"]');
const comingSoonMenu = await page.waitForSelector('[role="dialog"] a[href="/shop"]');
check("Coming Soon uses the working global mobile menu", Boolean(comingSoonMenu));
await page.click('[role="dialog"] a[href="/shop"]');
await page.waitForFunction(() => location.pathname === "/shop");
check("Coming Soon header navigation opens Shop", new URL(page.url()).pathname === "/shop");
await page.goto(`${BASE}/collections/apparel`, { waitUntil: "networkidle2" });
await page.click('body > footer a[href="/legal/privacy"]');
await page.waitForFunction(() => location.pathname === "/legal/privacy");
check("Coming Soon footer legal link opens Privacy", new URL(page.url()).pathname === "/legal/privacy");

await page.setViewport({ width: 1568, height: 828 });
await page.goto(`${BASE}/collections/lights`, { waitUntil: "networkidle2" });
await page.mouse.move(700, 400); // outside the image strip, so hover cannot pause it
const stripLeft = () => page.$eval('main [role="region"] [class*="group"]',
  (group) => group.getBoundingClientRect().left);
const startX = await stripLeft();
await wait(450);
const endX = await stripLeft();
check("Coming Soon photo strip travels right to left", endX < startX - 5, `${startX}px → ${endX}px`);
await page.hover('main [role="region"] [class*="frame"]');
await wait(80);
const pausedX = await stripLeft();
await wait(250);
check("hover pauses the photo strip", Math.abs((await stripLeft()) - pausedX) < 1);
await page.mouse.move(700, 400);
await page.focus('main [role="region"]');
const keyboardPause = await page.$eval('main [role="region"] [class*="track"]',
  (track) => getComputedStyle(track).animationPlayState);
check("keyboard focus pauses the photo strip", keyboardPause === "paused", keyboardPause);
await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
await page.goto(`${BASE}/collections/apparel`, { waitUntil: "networkidle2" });
const reducedSlider = await page.$eval('main [role="region"] [class*="track"]', (track) => ({
  animation: getComputedStyle(track).animationName,
  groups: track.querySelectorAll('[class*="group"]').length,
}));
check("reduced motion shows a static, repeated image strip",
  reducedSlider.animation === "none" && reducedSlider.groups === 6, JSON.stringify(reducedSlider));
await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "no-preference" }]);
const pluralIndex = await fetch(`${BASE}/collections`);
check("plural collections index resolves to the established Collection page",
  pluralIndex.status === 200 && new URL(pluralIndex.url).pathname === "/collection");

/* ---------- new arrivals editorial layout ---------- */
for (const width of [1440, 360]) {
  await page.setViewport({ width, height: 900 });
  await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
  await page.$eval('section[aria-label="New arrivals"]', (section) => section.scrollIntoView());
  await wait(950);
  const arrivals = await page.evaluate(() => {
    const section = document.querySelector('section[aria-label="New arrivals"]');
    const cards = [...(section?.querySelectorAll("article") ?? [])];
    const feature = cards.find((card) => card.dataset.variant === "feature");
    const small = cards.filter((card) => card.dataset.variant === "arrival");
    const box = (element) => {
      const rect = element?.getBoundingClientRect();
      return rect && { top: rect.top, left: rect.left, right: rect.right, bottom: rect.bottom, height: rect.height };
    };
    return {
      count: cards.length,
      feature: box(feature),
      small: small.map(box),
      featuredName: feature?.querySelector("h3")?.textContent?.trim(),
      hasConceptNotice: Boolean(feature?.querySelector('[class*="conceptBadge"]')),
      headingVisible: (() => {
        const heading = section?.querySelector("h2");
        const rect = heading?.getBoundingClientRect();
        const headerBottom = document.querySelector("body > header")?.getBoundingClientRect().bottom ?? 0;
        return Boolean(rect && rect.top >= headerBottom - 1 && rect.bottom < innerHeight &&
          getComputedStyle(heading).visibility === "visible");
      })(),
      uniqueLinks: new Set(cards.map((card) => card.querySelector('a[href^="/shop/"]')?.getAttribute("href"))).size,
    };
  });
  check(`new arrivals has one feature and four unique small cards at ${width}px`,
    arrivals.count === 5 && arrivals.small.length === 4 && arrivals.uniqueLinks === 5 &&
    arrivals.featuredName === "Himalayan Cedar Candle" && arrivals.hasConceptNotice);
  check(`new arrivals heading is visible below the fixed header at ${width}px`,
    arrivals.headingVisible);
  const [a, b, c, d] = arrivals.small;
  check(`new arrivals composition at ${width}px`,
    Boolean(arrivals.feature && a && b && c && d) &&
    Math.abs(a.top - b.top) < 2 && Math.abs(c.top - d.top) < 2 &&
    a.right < b.left && c.top > a.bottom &&
    (width >= 1024
      ? arrivals.feature.right < a.left && Math.abs(arrivals.feature.top - a.top) < 2
      : arrivals.feature.bottom < a.top),
    JSON.stringify({ feature: arrivals.feature, small: arrivals.small }));
}

/* ---------- Instagram gallery: desktop grid, mobile image-only slider ---------- */
const instagramUrl = "https://www.instagram.com/giftheritagenepal/";
const instagramImages = [
  "/images/instagram/clean-gypsum-jar-candle.webp",
  "/images/instagram/tulip-bouquet.webp",
  "/images/instagram/fluted-stone-candle.webp",
  "/images/instagram/cute-bowl-candle.webp",
  "/images/instagram/concrete-rugged-jar-candle.webp",
  "/images/instagram/concrete-gypsum-jar-candle.webp",
];
const instagramAssets = await Promise.all(instagramImages.map(async (src) => {
  const response = await fetch(`${BASE}${src}`);
  await response.arrayBuffer();
  return response.status === 200 && response.headers.get("content-type")?.includes("image/webp");
}));
check("all six uploaded Instagram WebP images are served", instagramAssets.every(Boolean));
for (const width of [1440, 810, 809, 768, 390, 320]) {
  await page.setViewport({ width, height: 900 });
  await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
  await page.$eval('section[aria-label="Instagram"]', (section) =>
    section.scrollIntoView({ block: "center" }));
  await page.mouse.move(width - 4, 120); // keep the pointer outside the slider
  await wait(850);
  const gallery = await page.$eval('section[aria-label="Instagram"]', (section) => {
    const viewport = section.querySelector('[class*="viewport"]');
    const track = viewport.querySelector('[class*="track"]');
    const groups = [...track.querySelectorAll('[class*="group"]')];
    const first = groups[0];
    const repeated = groups[1];
    const photos = (group) => [...group.querySelectorAll("img")].map((img) => {
      const url = new URL(img.getAttribute("src"), location.href);
      return url.searchParams.get("url") ?? url.pathname;
    });
    const tile = first.querySelector('[class*="tile"]');
    const tileRect = tile.getBoundingClientRect();
    const originalTiles = [...first.querySelectorAll('[class*="tile"]')];
    const repeatedLinks = [...repeated.querySelectorAll('a[href]')];
    return {
      heading: section.querySelector("h2")?.textContent?.trim(),
      followHref: section.querySelector("header a")?.getAttribute("href"),
      copy: section.querySelector('[class*="copy"]')?.textContent?.trim(),
      hashtag: section.querySelector('[class*="hashtag"]')?.textContent?.trim(),
      photos: photos(first),
      repeatedPhotos: photos(repeated),
      originalAlts: [...first.querySelectorAll("img")]
        .every((img) => img.alt.length > 20 && !img.alt.startsWith("Post by")),
      repeatedAltsEmpty: [...repeated.querySelectorAll("img")].every((img) => img.alt === ""),
      firstTwoLoaded: [...first.querySelectorAll("img")].slice(0, 2)
        .every((img) => img.complete && img.naturalWidth > 0),
      repeatedHiddenFromAT: repeated.getAttribute("aria-hidden") === "true" &&
        repeatedLinks.length === 6 && repeatedLinks.every((link) => link.tabIndex === -1),
      firstGroupDisplay: getComputedStyle(first).display,
      repeatedDisplay: getComputedStyle(repeated).display,
      viewportDisplay: getComputedStyle(viewport).display,
      viewportRole: viewport.getAttribute("role"),
      viewportTabIndex: viewport.getAttribute("tabindex"),
      desktopColumns: getComputedStyle(viewport).display === "grid"
        ? getComputedStyle(viewport).gridTemplateColumns.split(" ").length : 0,
      groupGap: getComputedStyle(first).gap,
      groupWidths: groups.map((group) => group.getBoundingClientRect().width),
      trackWidth: track.getBoundingClientRect().width,
      animationName: getComputedStyle(track).animationName,
      animationDuration: getComputedStyle(track).animationDuration,
      tileWidth: tileRect.width,
      tileHeight: tileRect.height,
      tileTop: tileRect.top,
      secondTileTop: tile.nextElementSibling?.getBoundingClientRect().top,
      instagramLinksIntact: originalTiles.length === 6 && originalTiles.every((tile) =>
        tile.getAttribute("href") === "https://www.instagram.com/giftheritagenepal/" &&
        tile.getAttribute("target") === "_blank" &&
        tile.getAttribute("rel")?.includes("noopener") &&
        tile.getAttribute("rel")?.includes("noreferrer") &&
        tile.querySelector('[class*="handle"]')?.textContent?.trim() === "@giftheritagenepal"),
      oldConceptBadgesGone: !first.querySelector('[class*="conceptBadge"]'),
      overlayDisplay: getComputedStyle(first.querySelector('[class*="overlay"]')).display,
      pageWidth: document.documentElement.scrollWidth,
    };
  });
  check(`Instagram shows six uploaded images linked to the profile at ${width}px`,
    gallery.heading === "Crafted, Gifted, Cherished." &&
    gallery.followHref === instagramUrl &&
    gallery.copy === "Tag #GiftHeritageNepal to be featured." &&
    gallery.hashtag === "#GiftHeritageNepal" &&
    JSON.stringify(gallery.photos) === JSON.stringify(instagramImages) &&
    JSON.stringify(gallery.repeatedPhotos) === JSON.stringify(instagramImages) &&
    gallery.originalAlts && gallery.repeatedAltsEmpty && gallery.firstTwoLoaded &&
    gallery.repeatedHiddenFromAT && gallery.oldConceptBadgesGone &&
    gallery.instagramLinksIntact && gallery.pageWidth === width);
  if (width >= 810) {
    check(`Instagram stays a static, zero-gap desktop grid at ${width}px`,
      gallery.viewportDisplay === "grid" && gallery.desktopColumns === (width >= 1200 ? 6 : 3) &&
      gallery.firstGroupDisplay === "contents" && gallery.repeatedDisplay === "none" &&
      gallery.viewportRole === null && gallery.viewportTabIndex === null &&
      gallery.animationName === "none" &&
      Math.abs(gallery.tileHeight - (width >= 1200 ? 300 : 338)) < 1);
  } else {
    check(`Instagram images form a seamless mobile slider at ${width}px`,
      gallery.viewportDisplay === "block" && gallery.viewportRole === "region" &&
      gallery.viewportTabIndex === "0" && gallery.firstGroupDisplay === "flex" &&
      gallery.repeatedDisplay === "flex" && gallery.groupGap === "12px" &&
      gallery.groupWidths.length === 2 &&
      Math.abs(gallery.groupWidths[0] - gallery.groupWidths[1]) < 1 &&
      Math.abs(gallery.trackWidth - 2 * gallery.groupWidths[0]) < 2 &&
      gallery.groupWidths[0] > width &&
      Math.abs(gallery.tileWidth - Math.max(220, Math.min(width * 0.72, 320))) < 1 &&
      Math.abs(gallery.tileWidth - gallery.tileHeight) < 1 &&
      Math.abs(gallery.tileTop - gallery.secondTileTop) < 1 &&
      gallery.animationName !== "none" && gallery.animationDuration === "36s" &&
      gallery.overlayDisplay === "none",
      `tiles=${gallery.photos.length}, tile=${Math.round(gallery.tileWidth)}px, groups=${gallery.groupWidths.map(Math.round).join("/")}px`);
  }
}
await page.setViewport({ width: 390, height: 900 });
await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
await page.$eval('section[aria-label="Instagram"]', (section) =>
  section.scrollIntoView({ block: "center" }));
await page.mouse.move(380, 120);
await wait(550);
const instagramPosition = () => page.$eval('section[aria-label="Instagram"]', (section) => ({
  x: section.querySelector('[class*="track"]').getBoundingClientRect().left,
  groupWidth: section.querySelector('[class*="group"]').getBoundingClientRect().width,
  headingY: section.querySelector("h2").getBoundingClientRect().top,
  hashtagY: section.querySelector('[class*="hashtag"]').getBoundingClientRect().top,
}));
const instagramStart = await instagramPosition();
await wait(550);
const instagramEnd = await instagramPosition();
const instagramTravel = ((instagramStart.x - instagramEnd.x) % instagramStart.groupWidth +
  instagramStart.groupWidth) % instagramStart.groupWidth;
check("only Instagram photos slide right to left on mobile",
  instagramTravel > 8 && instagramTravel < 90 &&
  Math.abs(instagramStart.headingY - instagramEnd.headingY) < 1 &&
  Math.abs(instagramStart.hashtagY - instagramEnd.hashtagY) < 1,
  `${Math.round(instagramTravel)}px, heading/hashtag fixed`);
await page.hover('section[aria-label="Instagram"] [class*="viewport"]');
await wait(100);
const instagramHoveredX = (await instagramPosition()).x;
await wait(250);
check("hover pauses the Instagram photo slider",
  Math.abs((await instagramPosition()).x - instagramHoveredX) < 1);
await page.mouse.move(380, 120);
await page.focus('section[aria-label="Instagram"] [class*="viewport"]');
await wait(100);
const instagramFocusedX = (await instagramPosition()).x;
await wait(250);
check("keyboard focus pauses the Instagram photo slider",
  Math.abs((await instagramPosition()).x - instagramFocusedX) < 1 &&
  await page.$eval('section[aria-label="Instagram"] [class*="track"]',
    (track) => getComputedStyle(track).animationPlayState) === "paused");

const instagramReducedPage = await browser.newPage();
await instagramReducedPage.setViewport({ width: 390, height: 900 });
await instagramReducedPage.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
await instagramReducedPage.goto(`${BASE}/`, { waitUntil: "networkidle2" });
const reducedInstagram = await instagramReducedPage.$eval(
  'section[aria-label="Instagram"] [class*="viewport"]', (viewport) => ({
    animation: getComputedStyle(viewport.querySelector('[class*="track"]')).animationName,
    repeatedDisplay: getComputedStyle(viewport.querySelectorAll('[class*="group"]')[1]).display,
    overflow: getComputedStyle(viewport).overflowX,
    scrollable: viewport.scrollWidth > viewport.clientWidth,
    pageOverflow: document.documentElement.scrollWidth > innerWidth + 1,
  }));
await instagramReducedPage.$eval('section[aria-label="Instagram"] [class*="viewport"]',
  (viewport) => { viewport.scrollLeft = 400; });
await wait(100);
const reducedScrollLeft = await instagramReducedPage.$eval(
  'section[aria-label="Instagram"] [class*="viewport"]', (viewport) => viewport.scrollLeft);
check("reduced motion keeps the six Instagram photos swipeable without animation",
  reducedInstagram.animation === "none" && reducedInstagram.repeatedDisplay === "none" &&
  reducedInstagram.overflow === "auto" && reducedInstagram.scrollable &&
  !reducedInstagram.pageOverflow && reducedScrollLeft > 0,
  JSON.stringify({ ...reducedInstagram, scrollLeft: reducedScrollLeft }));
await instagramReducedPage.close();

/* ---------- brand marquee ---------- */
const expectedPhrases = [
  "Crafted for Giving",
  "Customized Gift Packages",
  "Candles & Soaps",
  "Premium Bowls",
  "High Quality Tees & Shorts",
  "Lights",
];
for (const width of [1440, 360]) {
  await page.setViewport({ width, height: 900 });
  await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
  await page.$eval('section[aria-label="Brand statement"]', (section) =>
    section.scrollIntoView({ block: "center" }));
  const afterMarquee = await page.$eval('section[aria-label="Brand statement"]', (section) => ({
    next: section.nextElementSibling?.getAttribute("aria-label"),
    hasOldDuo: Boolean(document.querySelector('main section[aria-label="Editorial"]')),
  }));
  check(`Bestsellers immediately follows the marquee at ${width}px`,
    afterMarquee.next === "Bestsellers" && !afterMarquee.hasOldDuo);
  const before = await page.evaluate(() => {
    const track = document.querySelector('section[aria-label="Brand statement"] [class*="track"]');
    const groups = [...track.children];
    const style = getComputedStyle(track);
    return {
      phrases: [...groups[0].querySelectorAll('[class*="item"]')].map((item) =>
        item.firstChild?.textContent?.trim()),
      groupWidths: groups.map((group) => group.getBoundingClientRect().width),
      trackWidth: track.getBoundingClientRect().width,
      hiddenCopy: groups[1]?.getAttribute("aria-hidden") === "true" &&
        !groups[0]?.hasAttribute("aria-hidden"),
      animations: track.getAnimations().length,
      duration: style.animationDuration,
      x: new DOMMatrixReadOnly(style.transform).m41,
    };
  });
  await wait(850);
  const afterX = await page.$eval('section[aria-label="Brand statement"] [class*="track"]',
    (track) => new DOMMatrixReadOnly(getComputedStyle(track).transform).m41);
  check(`brand marquee has all six requested phrases at ${width}px`,
    JSON.stringify(before.phrases) === JSON.stringify(expectedPhrases));
  check(`brand marquee repeats without a gap at ${width}px`,
    before.hiddenCopy && before.groupWidths.length === 2 &&
    Math.abs(before.groupWidths[0] - before.groupWidths[1]) < 1 &&
    Math.abs(before.trackWidth - 2 * before.groupWidths[0]) < 2);
  check(`brand marquee slides right to left at ${width}px`,
    before.animations === 1 && before.duration === "32s" && afterX < before.x - 10,
    `${Math.round(before.x)}px → ${Math.round(afterX)}px`);
}
const reducedPage = await browser.newPage();
await reducedPage.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
await reducedPage.setViewport({ width: 360, height: 900 });
await reducedPage.goto(`${BASE}/`, { waitUntil: "networkidle2" });
await reducedPage.$eval('section[aria-label="Brand statement"]', (section) =>
  section.scrollIntoView({ block: "center" }));
const reducedMotion = await reducedPage.$eval('section[aria-label="Brand statement"] [class*="track"]',
  (track) => ({
    name: getComputedStyle(track).animationName,
    count: track.getAnimations().length,
    duplicateHidden: getComputedStyle(track.children[1]).display === "none",
    allVisible: [...track.children[0].children].every((item) => {
      const rect = item.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && rect.left >= -1 && rect.right <= innerWidth + 1;
    }),
    overflow: document.documentElement.scrollWidth > innerWidth + 1,
  }));
check("brand marquee shows all six phrases without movement under reduced motion",
  reducedMotion.name === "none" && reducedMotion.count === 0 &&
  reducedMotion.duplicateHidden && reducedMotion.allVisible && !reducedMotion.overflow,
  JSON.stringify(reducedMotion));
await reducedPage.close();

await page.setViewport({ width: 1440, height: 900 });
await page.goto(`${BASE}/shop?filter=new`, { waitUntil: "networkidle2" });
const newEdit = await page.$$eval('main article[data-variant="grid"]', (cards) =>
  cards.map((card) => card.querySelector('a[href^="/shop/"]')?.getAttribute("href"))
);
check("View all includes the five displayed new arrivals", newEdit.length === 5 &&
  new Set(newEdit).size === 5 && newEdit.includes("/shop/soap-gift-trio"));

/* ---------- removed signup + gifting call to action ---------- */
await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
const removedSignup = await page.evaluate(() => ({
  hasForm: Boolean(document.querySelector('section[aria-label="Newsletter"], #newsletter-email')),
  hasInvite: document.documentElement.innerHTML.includes("Join the list for early access"),
}));
check("homepage has no mailing-list form or invitation",
  !removedSignup.hasForm && !removedSignup.hasInvite);
const ctaAndFooter = await page.evaluate(() => {
  const cta = document.getElementById("gifting");
  const footer = document.querySelector("footer");
  return { ctaBottom: cta?.getBoundingClientRect().bottom, footerTop: footer?.getBoundingClientRect().top };
});
check("footer follows the gifting CTA without an empty signup block",
  typeof ctaAndFooter.ctaBottom === "number" &&
  typeof ctaAndFooter.footerTop === "number" &&
  Math.abs(ctaAndFooter.ctaBottom - ctaAndFooter.footerTop) < 2,
  JSON.stringify(ctaAndFooter));
const [removedGet, removedPost] = await Promise.all([
  fetch(`${BASE}/api/newsletter`),
  fetch(`${BASE}/api/newsletter`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "qa@example.invalid" }),
  }),
]);
check("removed signup endpoint rejects GET and POST",
  removedGet.status === 404 && removedPost.status === 404,
  `GET ${removedGet.status}, POST ${removedPost.status}`);
const giftingCTA = await page.$eval("section#gifting", (section) => ({
  title: section.querySelector("h2")?.textContent?.trim(),
  description: section.querySelector('p[class*="lede"]')?.textContent?.trim(),
  link: section.querySelector("a")?.getAttribute("href"),
  button: section.querySelector("a")?.textContent?.trim(),
}));
check("gifting CTA describes the business without a drop or waitlist",
  /thoughtful gift/i.test(giftingCTA.title ?? "") &&
  /selected aesthetic bowls and premium candle jars/i.test(giftingCTA.description ?? "") &&
  /Bhaktapur/i.test(giftingCTA.description ?? "") &&
  !/300 made|restock|waitlist|next release/i.test(JSON.stringify(giftingCTA)));
check("gifting CTA links to the gift edit",
  giftingCTA.link === "/shop?filter=gift" && /gift edit/i.test(giftingCTA.button ?? ""),
  giftingCTA.link ?? "missing link");
for (const width of [1440, 360]) {
  if (width === 360) {
    await page.setViewport({ width, height: 780 });
    await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
  }
  await page.$eval("section#gifting", (section) => section.scrollIntoView({ block: "center" }));
  await wait(900);
  const visibleTitle = await page.$eval("section#gifting h2", (heading) => {
    const rect = heading.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 &&
      getComputedStyle(heading).visibility === "visible" &&
      Number(getComputedStyle(heading).opacity) > 0.9;
  });
  check(`gifting CTA heading renders visibly at ${width}px`, visibleTitle);
}
await page.setViewport({ width: 1440, height: 900 });
await page.goto(`${BASE}/shop?filter=gift`, { waitUntil: "networkidle2" });
const giftDestination = await page.evaluate(() => ({
  heading: document.querySelector("main h1")?.textContent?.trim(),
  selected: [...document.querySelectorAll('main a[aria-current="page"]')].map(
    (link) => link.textContent?.trim(),
  ),
  count: document.querySelectorAll('main article[data-variant="grid"]').length,
}));
check("gift edit shows filtered products", giftDestination.heading === "Gift edit" &&
  giftDestination.selected.includes("Gift edit") && !giftDestination.selected.includes("All") &&
  giftDestination.count > 0,
  `${giftDestination.count} products`);
await page.goto(`${BASE}/shop?drop=core-batch`, { waitUntil: "networkidle2" });
check("old release URL now shows the real gift edit",
  (await page.$eval("main h1", (heading) => heading.textContent?.trim())) === "Gift edit" &&
  (await page.$$eval('main article[data-variant="grid"]', (cards) => cards.length)) === giftDestination.count);

/* ---------- link integrity ---------- */
const internal = new Set();
for (const route of [
  "/", "/shop", "/collection", "/collection?category=candles", "/collections/candles",
  "/collections/soaps", "/collections/bowls-jars", "/collections/lights", "/collections/apparel",
  "/occasions", "/occasions?occasion=tihar", "/shop/himalayan-cedar-candle",
  "/journal", "/about", "/help", "/contact", "/legal/privacy", "/legal/terms",
]) {
  await page.goto(BASE + route, { waitUntil: "networkidle2" });
  const hrefs = await page.$$eval("a[href]", (as) =>
    as.map((a) => a.getAttribute("href")).filter((h) => h && h.startsWith("/"))
  );
  hrefs.forEach((h) => internal.add(h.split("#")[0] || "/"));
}
let broken = 0;
const brokenList = [];
for (const href of internal) {
  const res = await page.goto(BASE + href, { waitUntil: "domcontentloaded" });
  if (res.status() >= 400) {
    broken += 1;
    brokenList.push(`${res.status()} ${href}`);
  }
}
check(`all ${internal.size} internal links resolve`, broken === 0, brokenList.join(", "));

await browser.close();

const failed = results.filter((r) => !r.pass);
console.log(`\n${failed.length ? `✗ ${failed.length} failed` : `✓ ${results.length} interaction checks passed`}`);
process.exit(failed.length ? 1 : 0);
