# Gift Heritage Nepal — CMS & storefront admin

The storefront is a Next.js 16 app. The admin is **Payload CMS 3**, mounted in the
same app at `/admin`, so one deploy serves both and they share one TypeScript
codebase.

```
Browser ──▶ Next.js (App Router)
              ├── /                 storefront (static, revalidated by admin hooks)
              ├── /api/*            checkout, discounts, seed, Payload REST
              └── /admin            Payload admin (dynamic, auth required)
Payload ──▶ SQLite file (payload.db) + uploads in public/media
```

## First run

```bash
npm install
cp .env.example .env          # then set PAYLOAD_SECRET
npm run dev                   # http://localhost:3000
```

| Variable | Purpose |
|---|---|
| `PAYLOAD_SECRET` | Signs admin sessions. Use a long random string in production. |
| `DATABASE_URI` | SQLite location, default `file:./payload.db`. |
| `NEXT_PUBLIC_SERVER_URL` | Public origin of the site (used by Payload, emails, media). |
| `SEED_TOKEN` | Shared secret for the seed/verification endpoints. |

### Seed the catalogue

With the server running:

```bash
curl -X POST http://localhost:3000/api/seed -H "x-seed-token: dev-seed-token"
```

This creates the admin account, imports the product images, the five
collections, six occasions, all 16 products (with variants and bestseller
flags), the announcement messages and two demo discount codes. Concept listings
are seeded without invented dimensions or manufacturer details. The seed is
idempotent: running it again only tops up or refreshes recognized demo records.
The retired signup invitation is hidden from the storefront even in older CMS
databases. If the catalogue seed is run again, it also deletes only that exact
old announcement, leaving staff-edited announcement messages intact. There is
no need to rerun the full catalogue seed solely to hide the invitation; you can
remove the old record manually in the admin instead.

After the bowls-and-candle-jars catalogue refresh, rerun this endpoint to update
recognizable original demo products and the two affected collections in an
existing CMS. It preserves prices, stock, SKUs and staff-edited product stories
or primary images; custom CMS records should be reviewed manually. The new
candle, bowl and candle-jar images are illustrative concepts, not photographs
of confirmed inventory or materials. Confirm specifications, dimensions and
makers, and replace concepts with real product photos before publishing.

For a newly seeded database, the default admin account is
`hello.giftheritagenp@gmail.com` / `Heritage@2026` (or the value of
`SEED_ADMIN_EMAIL` if set). Change the password after the first login.

Existing CMS databases retain their saved admin login and Store settings when
code defaults change. If upgrading one, update **Store settings → Support email**
to `hello.giftheritagenp@gmail.com` in `/admin`. Update the admin user's login
email separately under **Users** only if you intend to change how they sign in;
no account is silently renamed by this code change.

## Seeing the admin (previews and local)

The admin cannot be signed into inside an embedded preview: browsers refuse
third-party cookies in framed pages, so the session never sticks and the form
re-renders. Run through **First run** above, then open
<http://localhost:3000/admin> in a normal browser tab and sign in with the
default account. Nothing about the login is broken there — framing is the only
difference.

If the admin has to run inside a frame (a hosted preview pane), start the server
with `PAYLOAD_COOKIE_CROSS_SITE=true` so the session cookie is issued
`SameSite=None; Secure`. That only helps where the browser still allows
third-party cookies, and it needs HTTPS — leave it off locally.

Two helpers when something looks wrong:

- `/diag` — framing, protocol, cookie availability and a login test using your current admin credentials.
- `/admin-preview` — a captioned walkthrough of the admin screens.

## Ten-minute tour

For a freshly seeded database, open `/admin` and sign in with
`hello.giftheritagenp@gmail.com` / `Heritage@2026`. For an existing database,
use its current admin credentials.

1. **Home** — the KPIs, the 14-day revenue chart, Top products, recent orders,
   low stock. Every number is live from the database.
2. **Products → any product** — the form runs top to bottom in the order the
   brief asks for. Open the *Gifting* tab for occasion, collections and the
   “Show in Bestsellers” checkbox.
3. **Bestsellers round trip** — untick the checkbox, save, open `/` in the
   storefront: the product is gone from the Bestsellers grid. Tick it again,
   save, reload: it is back. (Collection hooks revalidate the page; no deploy.)
4. **Orders → newest** — every order placed at `/checkout` lands here with its
   customer, delivery address, line items, discount and totals. Change a status
   and it shows on the dashboard pill.
5. **Discounts** — edit `WELCOME10` to 20% and try it at checkout; the bag
   total updates. Set `active` off and the code is rejected with a reason.
6. **Announcements** — edit a message (or add one); the bar above the storefront
   header picks it up and cycles through it every 5s. `Store settings` switches
   between slide and marquee, or turns the bar off.
7. **Code snippets** — paste a tag into Head, save, then view source on the
   storefront: it sits between `<head>` and `</head>`. Body code appears as the
   first thing inside `<body>`; footer code inside `<footer>`. `npm run
   cms:verify` proves the placement automatically.
8. **Media** — uploads are resized to thumbnail/card/wide automatically and
   served from `/api/media/file/...`.
9. **Users** — add a second admin account, or change the seeded password.

### Sign-in loops? Open the admin in its own tab

Preview panes embed the site in an iframe. Browsers refuse to store third-party
cookies in framed pages, so the `payload-token` session cookie is dropped and
Payload sends you back to the form every time — it looks like a login loop but no
credentials are wrong.

The login screen now detects this and offers an **Open in a new tab** button.
You can always go straight to the admin's own URL
(`https://<preview-host>/admin`) in a new browser tab; cookies work normally
there.

## Collections

| Collection | What it holds |
|---|---|
| **Products** | Everything sold, in the eight sections the brief specifies. |
| **Collections** | Admin categories for products (Candles, Bowls & Jars, Soaps, Lights, Apparel). |
| **Occasions** | A product's primary admin occasion: Dashain, Tihar, weddings, housewarming, birthdays or corporate. |
| **Orders** | Created by the storefront checkout; staff update status. |
| **Discounts** | Codes validated server-side at checkout. |
| **Announcements** | Messages for the sliding bar above the header. |
| **Media** | Images and video, auto-resized to thumbnail/card/wide. |
| **Users** | Admin accounts. |

### Storefront browsing

`/shop`, `/collection`, `/occasions` and the category landings use the same
checked-in product catalogue and framed card grid. Collection uses the
categories in `src/data/home.ts`. Candles, Soaps and Bowls & Jars have editorial
landing pages at `/collections/candles`, `/collections/soaps` and
`/collections/bowls-jars` (copy and public slugs in `src/data/collection-pages.ts`).
Lights and Apparel category links now open the shared Coming Soon design at
`/collections/lights` and `/collections/apparel` (the user-supplied editorial
photos are cropped into `public/images/coming-soon/`). These two routes have
no storefront chrome so they match the reference image; the brand label links
back to Collection. The original `/collection?category=` URLs still work, as do
Shop's filters and the existing product listings. `/collections` redirects to
the established `/collection` index.
Occasions uses the curated product-slug lists in `src/data/occasions.ts`; one
product can appear under several occasions. Changing an admin relationship
alone does **not** change these storefront lists: Shop's prices, product pages
and cart also come from the checked-in catalogue. Update the catalogue or
occasion list and deploy when changing public listings.

### The product form, in order

1. **Meta & slug** — meta title, slug, meta description, excerpt
2. **Story & media** — rich-text story, photo/video gallery
3. **Pricing & stock** — price, compare-at price, stock, SKU, low-stock threshold
4. **Variants** — name, SKU, price, stock per variant
5. **Size & weight** — length, width, height, weight, unit
6. **Manufacturer** — name, country, contact, address
7. **Occasion + collections** — on the *Gifting* tab
8. **“Show in Bestsellers”** — on the *Gifting* tab

Products with the bestseller flag checked are the only thing the homepage
“Bestsellers” grid reads (up to eight checked products, newest first). Unchecking it removes the product on the next admin
save (the collection's afterChange hook revalidates the storefront).

## Code snippets (head / body / footer)

`Storefront → Code snippets` has exactly three blocks:

| Block | Where the code lands |
|---|---|
| Head | Between `<head>` and `</head>` — parsed into real `<script>`, `<style>`, `<meta>`, `<link>`, `<noscript>`/`<title>` elements, because a wrapper `<div>` inside `<head>` would make the browser close the head early. |
| Body | First thing inside `<body>`, before the header. |
| Footer | Inside `<footer>`, after the footer's own content. |

Each block has an on/off switch. Body and footer blocks are emitted verbatim;
head blocks are parsed so the tags stay legal inside `<head>`.

Verify it end to end against a running server:

```bash
npm run cms:verify -- http://localhost:3100
```

The script writes markers into all three blocks, loads `/`, `/shop`, `/help` and
`/bag`, asserts the byte offsets sit inside `<head>`, `<body>` and `<footer>`,
checks the admin itself is untouched, then restores the previous values.

## Orders, discounts and checkout

- `/api/discount` validates a code against the CMS (active, expiry, minimum
  spend, usage limit) and returns the amount to deduct.
- `/api/checkout` re-prices the bag from the catalogue, re-validates the code,
  applies delivery, writes the order and increments the code's redemption count.
  Client prices are never trusted.
- The order appears immediately in `Admin → Orders` and on the dashboard's
  “Recent orders” table. The Orders REST collection is staff-only for reads and
  writes (anonymous requests receive 403); guest checkout creates orders only
  through the validated server route above.

### Payment

Checkout offers two methods, and the order stores which one was used:

| Method | What happens |
|---|---|
| **Online payment** | The page shows the bank QR and account details, and the customer must attach a receipt (image or PDF, max 8 MB) before the order can be placed. |
| **Cash on delivery** | Nothing to upload. The page says “Keep Rs … ready at your pickup location” and the order is placed straight away. |

The receipt is stored in the **Payment proofs** collection (`Admin → Sales →
Payment proofs`), which lives outside `public/` and is staff-only — an anonymous
request gets a 403. Open the order, check the amount on the receipt, then tick
**Payment verified**.

**Delivery charge:** the total is always shown as *Product price* + *Delivery
charge* = *Total amount*. Delivery is Rs 150, waived once the product value is
**over** Rs 5,000 (exactly Rs 5,000 still pays the fee, matching the announcement
bar). The rule lives in `deliveryChargeFor()` in `src/data/site.ts` and is applied
by the API, not the browser.

**Replacing the QR:** `Admin → Storefront → Store settings → Payment — bank
transfer`. Upload the QR from your bank and set the account fields; until then
the checkout falls back to `public/images/payment-qr.png` (regenerate it with
`node scripts/make-payment-qr.mjs`).

The checkout page asks `/api/payment-info` for the QR and bank lines, so changing
them in the admin needs no redeploy.

## Store settings

`Storefront → Store settings` controls the announcement bar (on/off, slide or
marquee, seconds per message), the free-delivery threshold, delivery fee and
support email.

## Admin design notes

- Home is a custom Shopify-style dashboard (`src/components/admin/Dashboard.tsx`):
  greeting, four KPIs, recent orders, low stock, quick actions.
- The sidebar is pinned open above 1025px (Payload collapses it under 1440px by
  default, which leaves most laptops looking bare).
- The palette in `src/app/(payload)/custom.scss` is the storefront's own list,
  taken from `src/app/globals.css` and the site CSS — nothing outside it:
  bone `#f1efea`, ink `#0e0e0e`, surface `#e4e1da`, muted `#6b6862`,
  muted-on-surface `#625f59`, ink-soft `#3a3733`, white, rust `#c8431c`,
  success `#1f6b43` and error `#a32a17` (the colours the storefront already uses
  for discounts and form errors), plus the border greys `#cfcabf`/`#c9c4ba` and
  ink at 8/14/24% for hairlines.
- The canvas is pure white (`--theme-bg`) — sidebar, header and page share it —
  and the contrast comes from hairlines, bone bands and the type itself: ink
  `#0e0e0e` for body and headings, ink-soft for table headers and nav labels,
  muted `#6b6862` for descriptions (5.55:1 on white), `#cfcabf` edges on tables,
  panels, inputs and the search box, bone on the controls bar and table headers,
  surface on pills and secondary buttons.
- Where it shows: an ink revenue card beside a rust-wash orders card, rust chart
  bars, rust/ink/surface/green status pills, a rust rule under the wordmark and
  under table headers, rust focus rings and tab underlines.
- **Geist Mono** is self-hosted by `geist/font/mono` in both storefront and admin
  root layouts for body copy, labels, forms, navigation and controls. Headings
  retain their original type: self-hosted condensed **Mona Sans** on the
  storefront and **Helvetica** in the admin. Neither layout needs an external
  font request.
- The sidebar is one flat column of twelve pill rows on a white rail: a 20px
  icon per row (CSS mask, so it takes the row's colour), 15px labels, 10px
  between rows and no group headers. The current page gets a pale success-green
  fill, a matching hairline and a 26px ink tab at its left edge. Counts ride on
  the right of a row: `NavBadges` (`admin.components.afterNavLinks`) puts the
  pending-order count on Orders and the out-of-stock count on Products, and
  removes the badge when the count is zero. `NavHome`
  (`admin.components.beforeNavLinks`) adds the Home row above the groups and
  sets `aria-current` so the dashboard lights up like any other page.
- Page rhythm: every list and every document opens 28px below the app header
  and closes 28px under its last block (`--ghn-page-pad`), with the same left
  gutter (`--gutter-h`) — Home, lists, documents and globals share one frame.
  Stat cards, chart bars, status pills, tabs, buttons and focus rings all draw
  from the same five colours.
- Verified with `npm run qa:admin` — no horizontal overflow from 320px to 2560px
  across dashboard, product list, product edit, orders and code snippets.

## QA scripts

| Command | What it checks |
|---|---|
| `npm run qa` | Sitemap routes × 4 widths: overflow, console, failed requests, titles, OG, axe |
| `npm run qa:flows` | Menu, filters, bag, policies, contact form, catalogue and link checks |
| `npm run qa:contact` | No-JavaScript form validation and intercepted FormSubmit POST (no email sent) |
| `npm run qa:commerce` | Bag → checkout → discount, saved-order totals and private CMS access |
| `npm run cms:verify` | head/body/footer snippet placement |
| `npm run qa:admin` | admin screens/admin overflow at 320–2560px |
| `npm run conformance` | layout conformance (grid, wordmark scale) |

All of them expect a production server: `npx next start -p 3100`.
