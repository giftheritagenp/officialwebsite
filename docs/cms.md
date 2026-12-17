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

This creates the admin account, imports the 19 product photographs, the five
collections, six occasions, all 16 products (with variants, dimensions,
manufacturer and bestseller flags), the announcement messages and two demo
discount codes. It is idempotent: running it again only tops up what is missing.

Default admin account: `hello@giftheritagenepal.com` / `Heritage@2026` — change
the password after the first login.

## Collections

| Collection | What it holds |
|---|---|
| **Products** | Everything sold, in the eight sections the brief specifies. |
| **Collections** | Storefront categories (Candles, Tableware, Soaps, Lights, Apparel). Improves product filtering. |
| **Occasions** | Dashain, Tihar, weddings, housewarming, birthdays, corporate. |
| **Orders** | Created by the storefront checkout; staff update status. |
| **Discounts** | Codes validated server-side at checkout. |
| **Announcements** | Messages for the sliding bar above the header. |
| **Media** | Images and video, auto-resized to thumbnail/card/wide. |
| **Users** | Admin accounts. |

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
“Bestsellers” rail reads. Unchecking it removes the product on the next admin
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
  applies delivery (free over Rs 5,000, otherwise Rs 150), writes the order and
  increments the code's redemption count. Client prices are never trusted.
- The order appears immediately in `Admin → Orders` and on the dashboard's
  “Recent orders” table.

## Store settings

`Storefront → Store settings` controls the announcement bar (on/off, slide or
marquee, seconds per message), the free-delivery threshold, delivery fee and
support email.

## Admin design notes

- Home is a custom Shopify-style dashboard (`src/components/admin/Dashboard.tsx`):
  greeting, four KPIs, recent orders, low stock, quick actions.
- The sidebar is pinned open above 1025px (Payload collapses it under 1440px by
  default, which leaves most laptops looking bare).
- The palette, radii and type in `src/app/(payload)/custom.scss` mirror the
  storefront: bone background, ink text, rust accent.
- Verified with `npm run qa:admin` — no horizontal overflow from 320px to 2560px
  across dashboard, product list, product edit, orders and code snippets.

## QA scripts

| Command | What it checks |
|---|---|
| `npm run qa` | 29 storefront routes × 4 widths: overflow, console, failed requests, titles, OG, axe |
| `npm run qa:flows` | 14 interaction checks (menu, filters, bag, newsletter…) |
| `npm run qa:commerce` | add to bag → checkout → discount → order visible in CMS |
| `npm run cms:verify` | head/body/footer snippet placement |
| `npm run qa:admin` | admin screens/admin overflow at 320–2560px |
| `npm run conformance` | layout conformance (grid, wordmark scale) |

All of them expect a production server: `npx next start -p 3100`.
