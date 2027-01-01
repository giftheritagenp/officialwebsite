# Gift Heritage Nepal — CMS & storefront admin

The storefront is a Next.js 16 app. The admin is **Payload CMS 3**, mounted in the
same app at `/admin`, so one deploy serves both and they share one TypeScript
codebase.

```
Browser ──▶ Next.js (App Router)
              ├── /                 storefront (static, revalidated by admin hooks)
              ├── /api/*            checkout, discounts, seed, Payload REST
              └── /admin            Payload admin (dynamic, auth required)
Payload ──▶ SQLite file (payload.db) by default, or PostgreSQL (e.g. Neon) via DATABASE_URI; uploads in public/media
```

## First run

```bash
npm install
cp .env.example .env          # set random PAYLOAD_SECRET, SEED_TOKEN (32+),
                              # and SEED_ADMIN_PASSWORD (20+); do not commit .env
npm run dev                   # http://localhost:3000
```

| Variable | Purpose |
|---|---|
| `PAYLOAD_SECRET` | Signs admin sessions. Use a long random string in production. |
| `DATABASE_URI` | Defaults to SQLite at `file:./payload.db`. A `postgres://` or `postgresql://` URL selects Payload's PostgreSQL adapter (for example, a Neon connection string). |
| `NEXT_PUBLIC_SITE_URL` | Public canonical origin for canonical links and absolute Open Graph/Twitter/schema URLs. Any `www.` prefix is dropped, so canonical URLs always use the `www`-free domain; `www.giftheritagenepal.com` redirects to it. Default `https://giftheritagenepal.com`. |
| `PAYLOAD_SERVER_URL` | Optional absolute Payload origin for emails; uploads are relative by default. |
| `SEED_TOKEN` | Unique random secret of 32+ characters for one-time seeding and local snippets QA. Unset after onboarding. No default token is accepted. |
| `SEED_ADMIN_PASSWORD` | Unique 20+ character admin password required when seeding a new database. Set `SEED_ADMIN_EMAIL` if the default shop contact address should not be used as the admin login. |

### Using Neon / PostgreSQL

Set `DATABASE_URI` in the deployment environment to Neon’s PostgreSQL connection
string (`postgresql://…?sslmode=require`). This selects Payload's PostgreSQL
adapter; a PostgreSQL URL alone is not enough if the adapter dependency/config
is absent. Keep the URL secret. Use Neon’s pooled connection string for normal
serverless runtime traffic. Local SQLite remains the default when `DATABASE_URI`
is unset or uses a `file:` URL.

**Do not point the live site at a new Neon database until its schema and data
are ready.** SQLite contents are not copied to Neon automatically, and the
existing production-only additive schema upgrades are SQLite-specific. PostgreSQL
normally requires Payload migrations generated and applied for this app’s current
collections/globals before production use. For a verified, completely empty
Neon database only, the one-time `PAYLOAD_INIT_EMPTY_POSTGRES=true` bootstrap
can create the schema during the first production build's Payload initialization
(or on the first runtime initialization). It checks for existing current-schema
tables and refuses to push if any exist. Remove the flag from Vercel after the
schema is initialized and the first admin is created, then use versioned Payload
migrations for future schema changes. Do not use this bootstrap on a database
with data, or set any destructive database-reset flag in production.

SQLite contents are not copied to Neon automatically. Back up the SQLite
database and uploads, then plan/import records and media separately if they
must be retained. The new empty database will need a new first admin account.

### Bootstrap the admin account

The site ships with **no demo content**: products, collections, occasions,
journal posts, customers, media and discount codes are created by you in the
admin. The only thing a fresh database needs is its first admin account.

Generate independent random values for `PAYLOAD_SECRET`, `SEED_TOKEN` and
`SEED_ADMIN_PASSWORD` in your private env file before starting the server. With
the server running and your token loaded into your shell environment, run:

```bash
curl --fail -X POST http://localhost:3000/api/seed -H "x-seed-token: ${SEED_TOKEN}"
```

Never pass seed credentials through a public URL or commit them to Git. Disable
seeding after use: unset `SEED_TOKEN` from the server's environment and restart.
A new Payload database also exposes a first-user bootstrap route until an
admin exists; **do not expose an empty database on the public internet**.
Production `npm run start` expects an initialized Payload schema: a completely
blank SQLite file returns an error rather than silently running a schema push.
For a first installation, initialize the database with the private `npm run dev`
first-run procedure above, create your Admin or run the token-guarded bootstrap,
and only then use the backed-up database with the production build. Never run
the dev schema push against a populated production database; it can prompt to
drop tables. Restore and rehearse backups before an upgrade.

The admin login email defaults to the shop contact address (or
`SEED_ADMIN_EMAIL`), with the unique `SEED_ADMIN_PASSWORD` you provided. There
is no built-in password. Use a password manager and enable appropriate
host/network protections for `/admin`.

Existing CMS databases retain their saved admin login and Store settings when
code defaults change. If upgrading one, update **Store settings → Support email**
to `hello.giftheritagenp@gmail.com` in `/admin`. Update the admin user's login
email separately under **Users** only if you intend to change how they sign in;
no account is silently renamed by this code change.

### Purge retired demo records (older installs only)

Earlier versions of this project seeded a demo catalogue (products, five
collections, six occasions, three journal posts, demo media and two demo
discount codes) and QA runs may have left test orders and throwaway customer
records behind. If your database still holds them, delete them in one step with
the same private token:

```bash
curl --fail -X POST http://localhost:3000/api/seed \
  -H "x-seed-token: ${SEED_TOKEN}" -H "content-type: application/json" \
  -d '{"action":"purge-demo"}'
```

The purge deletes **only exact known demo identifiers** — the retired demo
product/collection/occasion/journal slugs, the demo discount codes
(`WELCOME10`, `FESTIVE500`), the demo media filenames, and test orders and
customers whose email uses a reserved test domain (e.g. `@example.com`) or whose
name starts with `QA`. Staff-created records, real orders and real customers are
untouched. The response reports what was deleted per collection; review
anything left behind in the admin and delete it manually. Take a database
backup first if you are unsure.

## Vercel deployment and the /admin URL

The `/admin` route is part of the Next.js deployment and is included in the
production build. Vercel Deployment Protection is separate from Payload's login:
when a `*.vercel.app` deployment URL is protected by Vercel SSO, Vercel intercepts
`/admin` before this app runs, so you see a Vercel access screen (or no Payload
login at all). Open `/admin` on an assigned custom domain, or change the Vercel
project's Deployment Protection policy if the `vercel.app` URL itself must be
public. Do not disable protection on preview deployments unless that is intended.

Before using the admin on Vercel, configure these variables in **Production and
Preview** (and Development if using `vercel dev`):

- `DATABASE_URI`: a persistent PostgreSQL/Neon connection string. Vercel's
  filesystem is ephemeral; the local SQLite default is deliberately rejected
  at Vercel runtime.
- `PAYLOAD_SECRET`: a unique random secret of at least 32 characters. Do not
  reuse the development value.
- `NEXT_PUBLIC_SITE_URL`: the canonical public site URL for this environment.

A deployment can build successfully while runtime-only secrets/database access
are still misconfigured. After setting or changing variables, redeploy so the
functions receive them. On the first install only, initialize an empty database
using the safe procedure in **Using Neon / PostgreSQL** and remove the bootstrap
flag afterward. Create an admin using the private seed process or Payload's
first-user setup. There is no built-in staff password. Never seed credentials
or expose an empty first-user database publicly.

## Seeing the admin (previews and local)

The admin cannot be signed into inside an embedded preview: browsers refuse
third-party cookies in framed pages, so the session never sticks and the form
re-renders. Run through **First run** above, then open
<http://localhost:3000/admin> in a normal browser tab and sign in with the
admin credentials you configured. Nothing about the login is broken there —
framing is the only difference.

If the admin has to run inside a frame (a hosted preview pane), start the server
with `PAYLOAD_COOKIE_CROSS_SITE=true` so the session cookie is issued
`SameSite=None; Secure`. That only helps where the browser still allows
third-party cookies, and it needs HTTPS — leave it off locally.

Two helpers when something looks wrong:

- `/diag` — framing, protocol, cookie availability and a login test using your current admin credentials.
- `/admin-preview` — a captioned walkthrough of the admin screens.

## Ten-minute tour

On a freshly bootstrapped database, open `/admin` and sign in with your configured
admin email and `SEED_ADMIN_PASSWORD`. For an existing database, use its current
admin credentials. Start by creating a product (with a photo in **Media**, a
price and a slug) and a collection or occasion to file it under — the storefront
renders whatever you publish and shows an empty catalogue until then.

1. **Home** — the KPIs, the 14-day revenue chart, Top products, recent orders,
   low stock. Every number is live from the database.
2. **Products → any product** — the form runs top to bottom in the order the
   brief asks for. Open the *Gifting* tab for occasion, collections and the
   “Show in Bestsellers” checkbox.
3. **Bestsellers round trip** — untick the checkbox, save, open `/` in the
   storefront: the product is gone from the Bestsellers grid. Tick it again,
   save, reload: it is back. (Collection hooks revalidate the page; no deploy.)
   The Bestsellers section stays hidden until at least one product is flagged.
4. **Orders → newest** — every order placed at `/checkout` lands here with its
   customer, delivery address, line items, discount and totals. Change a status
   and it shows on the dashboard pill.
5. **Discounts** — create a code (e.g. `WELCOME10`), try it at checkout; the
   bag total updates. Set `active` off and the code is rejected with a reason.
6. **Testimonials** — immediately below Discounts in the left menu. Add a
   customer's name, 1–5-star rating, content and Bought Product. Once a real
   entry exists, the homepage shows editor-managed testimonials and calculates
   their average rating and count without changing the existing card design.
   The Reviews section stays hidden until at least one testimonial exists.
7. **Announcements** — edit a message (or add one); the bar above the storefront
   header picks it up and cycles through it every 5s. `Store settings` switches
   between slide and marquee, or turns the bar off.
8. **Code snippets** — paste a tag into Head, save, then view source on the
   storefront: it sits between `<head>` and `</head>`. Body code appears as the
   first thing inside `<body>`; footer code inside `<footer>`. `npm run
   cms:verify` proves the placement automatically.
9. **Media** — image and video uploads are kept as their original files. With
   Vercel Blob configured they are served from Blob storage; locally from
   `/api/media/file/...`. No new resized copies are generated.
10. **Users** — add a second admin account, or change the bootstrap password.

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
| **Products** | Everything sold, in the sections the brief specifies; each product has its own SEO controls. |
| **Blog posts** | Journal articles, rich-text body, publication status and per-post SEO. |
| **Collections** | Admin categories for products — create the collections your catalogue needs. |
| **Occasions** | A product's primary admin occasion — create the occasions you gift for (festivals, weddings, corporate, …). |
| **Orders** | Created by the storefront checkout; staff update status. |
| **Customers** | Name, email address and phone number of people who have placed an order; created or refreshed automatically at checkout. Not staff Users. |
| **Discounts** | Codes validated server-side at checkout. |
| **Testimonials** | Customer name, rating, content and Bought Product for the existing homepage reviews rail; no customer image. |
| **Announcements** | Messages for the sliding bar above the header. |
| **Media** | Original image and video files, served without resizing or transcoding. |
| **Users** | Admin accounts. |

### Homepage testimonials

The **Testimonials** row appears directly below Discounts in the flat admin
sidebar. Create a record with **Customer's name**, **Rating** (one to
five stars), **Content** (up to 180 characters) and **Bought Product** (a text
label, so historical or non-catalogue purchases can still be named). No
customer photo is collected or displayed. Admins can edit or delete records;
saving revalidates the homepage immediately.

Until the first record is added, the homepage Reviews section stays hidden —
no sample quotes are shipped with the project. Once records exist, the rail
shows CMS testimonials, newest first; the heading's average and count are
computed from those displayed entries and the count is labelled *customer
testimonials*. The card structure, dimensions, motion and CSS are unchanged.

### Media quality and future uploads

Upload a photo or video under **Settings → Media**, then select it in a product's
**Story & media → Photos & video → Uploaded photo or video** field. Product
pages show uploaded images and videos in gallery order. Images fill the gallery
cards and may be visually cropped, without changing the original files. An external `videoUrl`
is **not** used for original playback: external platforms control their own
compression. The admin preview uses the original image too (large previews can
take longer to load).

Payload keeps original JPEG/PNG/GIF/WebP and video files without Sharp
re-encoding, auto-cropping or generating new thumbnail/card/wide copies. The
storefront selects the media record's original `url`, including on cards and
for the bank QR, and `next/image` runs unoptimized so its browser `src` is the
original file URL rather than `/_next/image`. Payload serves full files and
byte ranges for video with `Cache-Control: no-transform`. Existing resized
copies are not deleted; old size columns may remain in the database but are
no longer read. No destructive production migration or re-upload of earlier
originals is needed. New filenames are made safe/unique by Payload; this does
not change the contents of the file.

Uploads up to **256 MiB per file** are accepted by Payload's REST endpoint;
larger files are rejected, not compressed. Uploads are streamed to a temporary
file to avoid holding an entire video in server RAM. The hosting/proxy layer
must also allow requests this large. **On Vercel, store uploads in Vercel Blob
object storage** (`BLOB_READ_WRITE_TOKEN`, see
[docs/vercel-blob-storage.md](vercel-blob-storage.md)) — the serverless
filesystem is ephemeral and cannot serve `public/media`. For local development,
back up `public/media` **and** the database file together. Any CDN or image
service must honour `no-transform` and avoid transcoding. Cards may crop a
preview using CSS, while uploaded photos and videos on a product detail page
show the full frame. Browser scaling, decoding, colour management and display
hardware mean *on-screen pixels* cannot be guaranteed identical; the testable
guarantee is that uploaded and delivered **file bytes** match exactly.

On a **local** server, run `BASE_URL=http://localhost:3000 npm run
qa:media`. This uploads throwaway JPEG, PNG, animated GIF and playable video
fixtures, compares the saved originals with their HTTP responses (including a
video range), checks frontend media URLs/playback, then removes only its own
records and files.

### Storefront browsing

`/shop` lists the live CMS catalogue with collection filter chips; `/collection`
and `/occasions` display sections from Payload, with products determined by
their collection and occasion relationships; see `docs/grouped-catalogue.md`.
Those three listings share the same framed card design. The old editorial
landing pages under `/collections/...` now permanently redirect to the matching
`/collection?category=...` view.
Lights and Apparel category links open the shared Coming Soon design at
`/collections/lights` and `/collections/apparel` (the editorial photos are in
`public/images/coming-soon/`). These pages use the **same global Header and
Footer** as every other public storefront page; the brand label also links back
to Collection. The `/collection?category=` URLs and Shop filters still work.
`/collections` redirects to the `/collection` index.

### The product form, in order

1. **Meta, slug & SEO** — slug, Meta Title/Description, Excerpt, Keywords, Canonical URL, Featured Image, noindex/nofollow and social overrides
2. **Story & media** — rich-text story, photo/video gallery
3. **Pricing & stock** — base price, compare-at price, stock, SKU, low-stock threshold
4. **Variants & per-size prices** — size name, variant SKU, per-variant price, stock
5. **Size & weight** — length, width, height, weight, unit
6. **Manufacturer** — name, country, contact, address
7. **Occasion + collections** — on the *Gifting* tab
8. **“Show in Bestsellers”** — on the *Gifting* tab

#### Selling the same product at different prices per size

Each row of **4 · Variants & per-size prices** is one size or option the customer
picks. Put an amount in the row's **Price for this variant** to sell that size at
its own price; leave it empty and the size inherits the **Base price** above.
Nothing else needs changing — one rule prices the whole site:

| Where | What the customer sees |
|---|---|
| Product page | “From Rs …” when sizes differ in price; the chosen size's exact price under the size buttons |
| Bag and checkout summary | Each line uses its size's price |
| `/api/checkout` | Re-resolves the size's price from the CMS and stores it on the order line, so the bag and browser can never set a price |
| Order, receipt PDF and email | The price charged per line, with the size name |
| Product structured data | The lowest chargeable price as the headline offer, plus one offer per sized variant |

Rules worth knowing:

- A variant price of `0`, blank, or text is **ignored** and falls back to the base
  price — a typo can never make a product free.
- Renaming a size after customers have it in their bag does not re-price their
  bag: the old name no longer matches a variant, so that line falls back to the
  base price and the customer pays the base price unless they re-select.
- Per-variant **Stock** is recorded for your own tracking. Checkout still sells
  against the product-level stock field.
- Bags saved before per-size pricing existed keep working at the base price.

Products with the bestseller flag checked are the only thing the homepage
“Bestsellers” grid reads (up to eight checked products, newest first). Unchecking it removes the product on the next admin
save (the collection's afterChange hook revalidates the storefront).

## On-page SEO and journal editing

Four distinct admin forms own the requested SEO controls:

| Public URL | Admin form |
|---|---|
| `/shop/[slug]` | **Catalogue → Products → product → Overview → Meta, slug & on-page SEO** |
| `/journal/[slug]` | **Storefront → Blog posts → post → On-page SEO** |
| `/collection` | **Storefront → Collection page** (a *global*, not a collection category) |
| `/occasions` | **Storefront → Occasions page** (a *global*, not an occasion category) |

**Catalogue → Collections** and **Catalogue → Occasions** are the *sections
inside* those two directory pages. Their records intentionally have **no**
Meta Title, Description, Excerpt, Keywords, Canonical URL or Featured Image
controls. Their titles/descriptions continue to define section headings,
without turning either directory into a Shop-style flat listing.

All four SEO forms contain **Meta Title, Meta Description, Excerpt, Meta
Keywords, Canonical URL, Featured Image, noindex, nofollow, Social Title and
Social Description**. On save, the page produces `<title>`, description,
comma-separated keywords, a canonical link, robots directives and matching
Open Graph/Twitter tags. Meta Description falls back to the Excerpt, then the
page's built-in summary; social copy falls back to the final Meta Title and
Description. A blank Canonical URL uses `NEXT_PUBLIC_SITE_URL` plus the page
path. A category or occasion with products is its own page: it is canonical to
its query address and listed in the sitemap (unless the parent is noindex). One
with no products yet canonicalises to its **parent** page.
A manual canonical must be an absolute http(s) URL without query/fragment.
The selected Media **image** supplies the share preview with its Media alt
text; leave it blank for a confirmed product photo, a journal image or the
branded fallback image. Products without an uploaded photo use the branded
fallback rather than presenting a placeholder as a real product photo.
Video uploads are not used as SEO images.

The Excerpt is also visible: on journal detail/cards/homepage cards, at the top
of the parent directory (unless a category is selected), and on product pages
when it adds something beyond the existing story. An uploaded blog Featured
Image also becomes that post's hero and card image. Social Title/Description
only override share previews, not the visible article heading. **noindex**
removes that page from the sitemap; a canonical pointing to another URL also
keeps the duplicate URL out. Edits revalidate the storefront and sitemap.

Journal entries live only in **Blog posts** — nothing is checked into the
repository. Published posts appear at `/journal/[slug]`, in the Journal
listing, on the homepage editorial cards (most recent three) and in the
sitemap. Drafts are not public. The Journal sections stay hidden until at
least one post is published.

### Existing production SQLite database

Back up `payload.db` **and** `public/media` first. For an existing production
database, run these additive, idempotent upgrades against the same `DATABASE_URI`
**before the production build**, then build/start. Do not use Payload's
development schema push on live data. All three upgrades also run safely on
production startup in case the pre-build step was missed; development performs
the usual Payload schema push. None alter existing product SEO values or
category records. If the database still holds retired demo records, run the
token-guarded `purge-demo` action described above once.

```bash
DATABASE_URI=file:./payload.db npm run cms:seo:upgrade
DATABASE_URI=file:./payload.db npm run cms:testimonials:upgrade
npm run build
npm run start
# optionally POST /api/seed {"action":"purge-demo"} behind private network
# access with a 32+ character SEED_TOKEN; unset it and restart when done
```

With a **local** dev server running, verify the real dashboard controls,
a Save-button round trip, all four sets of rendered metadata, sitemap, draft
behaviour and cleanup:

```bash
BASE_URL=http://localhost:3000 npm run qa:seo
# In this sandbox's Chromium only: LD_LIBRARY_PATH=/tmp/al2023/lib
```

The SEO QA uses a temporary test admin and temporarily edits content; it only
runs against localhost and restores/deletes all its fixtures afterwards. Do
not run it against a live shop.

## Social previews and structured data

Every public **storefront** route has its own Open Graph URL, title, description,
type, site name, locale and reachable image, plus matching Twitter tags. This
includes the noindex Bag, Checkout, admin walkthrough and diagnostics pages;
none of those URLs shares as the homepage. Filtered Shop views (and categories
or occasions with no products) use the parent canonical, while every filtered
view uses its own URL in `og:url`, so a shared link reopens that filter. Their
title/description come from the visible selection, with a neutral branded share
image rather than an unrelated parent photo. Editors' social overrides and
uploaded share images still work on products, posts and the **unfiltered**
parent directories. Set
`NEXT_PUBLIC_SITE_URL` to the real public origin at build time; preview builds
otherwise intentionally advertise the production domain.

The server renders JSON-LD from **the same data shown on each page**:

| Route | Schema | Notes |
|---|---|---|
| Home | `WebPage`, `WebSite`, `OnlineStore` | Known company name, Bhaktapur address, email, Instagram and the stable `/brand/website-logo.svg` logo; no guessed phone or ratings. |
| Shop, Collection, Occasions, Journal | `CollectionPage`, `BreadcrumbList`, and an `ItemList` when items are visible | ItemList links reflect the actual cards or backend-defined group sections, including selected CMS category/occasion filters. Listings do **not** pretend to be individual Product results. |
| `/shop/[slug]` | `WebPage`, `BreadcrumbList`, `Product` + `Offer` for a valid positive displayed price | The Offer currency is NPR; the name, description, SKU and price are the values on that detail page. Products without uploaded photos are **not** marked with a product photo. No unverified availability, rating or review is emitted. Google's merchant listings require an actual product image. |
| `/journal/[slug]` | `WebPage`, `BreadcrumbList`, `BlogPosting` | The visible title/excerpt, actual article hero and displayed publication date are used. No author is invented while the posts have no public author/byline. |
| About, Help, Contact, legal pages | `AboutPage`, `ContactPage` or `WebPage` with appropriate breadcrumbs | Help is not falsely marked up as an FAQ. |
| Bag, Checkout, diagnostics, admin walkthrough, redirects and 404s | No rich-result JSON-LD | Utility pages retain noindex. 404s remain actual 404 responses with a single noindex tag. |

Generic WebPage/CollectionPage/ItemList schema helps describe the site but
is **not** a promise of a Google rich result. Put only confirmed item photos in
a product's Story gallery; leave the gallery empty when no real photo exists
yet, so no placeholder is marked up as a product photo. An SEO Featured Image
is a share preview, not proof of a product photo.
If stock, author or review information later becomes reliable and visible,
only then consider marking it up. CMS saves revalidate the storefront; newly
published posts and CMS-only products receive the same schema automatically,
while drafts do not. A newly
published post without an excerpt/body gets a visible, title-based summary
instead of empty social/schema descriptions; editors should still write a
specific excerpt.

After a production build, check the **actual HTML**, all sitemap pages,
representative filtered views, social images, schema URLs, displayed prices,
and noindex/404 handling without changing any records:

```bash
BASE_URL=http://localhost:3000 npm run qa:social-schema
# To also test dashboard saves and newly created CMS records (local only):
LD_LIBRARY_PATH=/tmp/al2023/lib BASE_URL=http://localhost:3000 npm run qa:seo
```

The local sweep cannot certify how Google will crawl future CMS edits or
whether a rich result will appear. After deployment, use Google's Rich Results
Test on real product/article URLs and monitor Search Console's Merchant listing,
Article, Breadcrumb and unparsable-structured-data reports. Fix reported
content/data issues rather than inventing missing properties.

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
- `/api/checkout` re-prices the bag from the catalogue (including each line's
  size price, see the variants section above), re-validates the code and
  guest delivery fields, applies delivery, writes the order and increments the
  code's redemption count. Client prices are never trusted. Guests supply a
  name, email, reachable phone, city/district, preferred delivery location and
  full address; nearby landmark and delivery instructions are offered too.
  There is no account requirement. Delivery details remain staff-only on the
  Order; the separate Customers List stores only name, email address and phone.
- The order appears immediately in `Admin → Orders` and on the dashboard's
  “Recent orders” table. The Orders REST collection is staff-only for reads and
  writes (anonymous requests receive 403); guest checkout creates orders only
  through the validated server route above.

### Payment

Checkout offers two methods, and the order stores which one was used:

| Method | What happens |
|---|---|
| **Online payment (bank transfer)** | Available only after staff upload a real bank QR and enter its matching account details. The page shows the QR and account details; the customer transfers the displayed total and must attach a receipt (image or PDF, max 8 MB) before placing an order. No card is charged by the website. Transfer is **not verified** until staff confirm it. |
| **Cash on delivery** | Always available. Nothing to upload. The page says “Keep Rs … ready at your delivery location” and the order is placed straight away, with payment still pending collection. |

The receipt is stored in the **Payment proofs** collection (`Admin → Sales →
Payment proofs`), which lives outside `public/` and is staff-only — an anonymous
request gets a 403. Open the order, check the amount on the receipt, then tick
**Payment verified**.

**Delivery charge:** the total shows *Product price* − *discount* + *Delivery
charge* = *Total amount*. At Rs 1,000 product value this is **Rs 1,150** before
any discount. Delivery is Rs 150 for product value **through** Rs 5,000 (exactly
Rs 5,000 → Rs 5,150), and free **above** Rs 5,000. Decide shipping from the
pre-discount product subtotal. Both browser and API use `deliveryChargeFor()`
in `src/data/site.ts`; the server re-prices every item. The legacy delivery
fields under Store settings are not the checkout pricing source.

**Activating bank transfer:** in `Admin → Storefront → Store settings → Payment —
bank transfer`, upload the QR **from your real bank**, enter its matching bank,
account name and account number, and verify the recipient before accepting a
customer transfer. No sample QR or account ships with the project. Older
installs that still hold the retired placeholder `0123456789012` are refused at
checkout; replace that value in Store settings rather than bypassing the guard.
Until a valid uploaded QR and real account details are configured, checkout
offers COD and displays bank transfer as unavailable. The API rejects
forged bank-transfer orders even when a receipt is supplied. There is no
card-payment gateway. `/api/payment-info` supplies the QR and account lines
once configured; changes in the admin need no redeploy. Proofs stay private;
staff must verify the receipt against the bank statement before marking
**Payment verified**. A placed order and verified payment are distinct.

## Store settings

`Storefront → Store settings` controls the announcement bar (on/off, slide or
marquee, seconds per message), support email and bank QR/account details.
The existing free-delivery threshold and delivery-fee fields are legacy settings;
checkout and bag currently use the shared fixed Rs 5,000/Rs 150 rule in
`src/data/site.ts`. Do not promise customers a new shipping rate by editing
those legacy fields alone.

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
- That white is pinned, not incidental: `admin.theme` is `"light"` in
  `payload.config.ts`. Payload's default `"all"` follows the OS/cookie
  preference, sets `data-theme="dark"` and repaints the canvas with its dark
  elevation colours; `custom.scss` therefore declares its palette for both
  `data-theme` values as a second guard, so the dashboard background stays
  `#ffffff`.
- Where it shows: an ink revenue card beside a rust-wash orders card, rust chart
  bars, rust/ink/surface/green status pills, a rust rule under the wordmark and
  under table headers, rust focus rings and tab underlines.
- **Geist Mono** is self-hosted by `geist/font/mono` in both storefront and admin
  root layouts for body copy, labels, forms, navigation and controls. Headings
  retain their original type: self-hosted condensed **Mona Sans** on the
  storefront and **Helvetica** in the admin. Neither layout needs an external
  font request.
- The sidebar is one flat column of thirteen pill rows on a white rail: a 20px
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

## How pages stay fast

- Product and journal pages are prerendered. `/shop`, `/collection` and
  `/occasions` render on demand, and links to them prefetch in full so the
  click is instant.
- CMS reads are cached until something is saved in `/admin`, or until the next
  deployment. A change made straight in the database appears after either one.
- Redirect rules are cached too: a new, edited or deleted rule applies within
  about ten seconds. The proxy reads them from an internal
  `/api/redirect-rules/<token>` route, so it never queries the database.
- A visitor's open tab can keep a prefetched page for up to five minutes.
- Checkout prices every item from the database, never from the cache.

## QA scripts

| Command | What it checks |
|---|---|
| `npm run qa` | Sitemap routes × 4 widths: overflow, console, failed requests, titles, OG, axe |
| `npm run qa:contact` | No-JavaScript form validation and intercepted FormSubmit POST (no email sent) |
| `npm run qa:checkout` | Delivery fields, bank-QR gating, Rs 1,000 / Rs 5,000 / over Rs 5,000 pricing unit tests |
| `npm run cms:verify` | head/body/footer snippet placement |
| `npm run qa:social-schema` | Read-only rendered Open Graph, Twitter and JSON-LD sweep across sitemap, filtered and noindex routes |
| `npm run qa:seo` | Local-only dashboard save/CMS creation tests; mutates and then restores/deletes temporary fixtures |
| `npm run qa:testimonials` | Local-only Testimonials sidebar, validation, create/edit/delete and rendered-homepage checks; cleans up its own fixtures |
| `npm run qa:admin` | admin screens/admin overflow at 320–2560px |
| `npm run conformance` | layout conformance (grid, wordmark scale) |
| `npm run perf:navigation` | Times each click through a shopping journey and flags full page reloads (read-only; `BASE_URL`, `--latency <ms>`) |

All of them expect a production server: `npx next start -p 3100`.
