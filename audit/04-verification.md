# Phase 4 — Verification report

Historical report from 2026-12-17 (PR #1); dimensions and check counts below
reflect that snapshot, not the current storefront. The signup block and
release promotion were subsequently removed; use the current QA scripts to
verify the present site.

Date: 2026-12-17
Branch: `arena/c198252b-officialwebsite` (PR #1)
Scope: homepage only (original 16 blocks), per the approved Phase 2 mapping.

---

## 1. Method

No browser existed in the sandbox, and Playwright/Puppeteer binary downloads
are blocked. Headless Chromium (`@sparticuz/chromium`) additionally needs NSPR
and NSS, so both were compiled from source, after which the audit runs against
a real Chrome:

| command | what it checks |
|---|---|
| `npm run verify` | six breakpoints: page-level overflow, elements escaping the viewport, console/page errors, failed requests, font availability, full-page screenshot |
| `npm run shots [width]` | per-section screenshots for visual review |
| `npm run a11y` | axe-core (WCAG 2.0/2.1 A + AA, best-practice) at 1440 and 360, plus the interaction contract |
| `npm run perf` | payload by type (CDP), FCP/LCP/CLS, layout-shift source nodes |
| `npm run pixdiff a.png b.png` | pixel diff, used to prove refactors are visually inert |

Dev server: `localhost:3000`. Production measurement: `next start -p 3100`.

---

## 2. Layout results — all six audit widths

| width | page height | horizontal overflow | escaping elements | console errors | failed requests | fonts |
|---|---|---|---|---|---|---|
| 360 | 10,305 px | none | 0 | 0 | 0 | Mona Sans / Switzer / Geist Mono |
| 768 | 12,432 px | none | 0 | 0 | 0 | all loaded |
| 1024 | 12,812 px | none | 0 | 0 | 0 | all loaded |
| 1440 | 13,381 px | none | 0 | 0 | 0 | all loaded |
| 1920 | 13,463 px | none | 0 | 0 | 0 | all loaded |
| 2560 | 13,569 px | none | 0 | 0 | 0 | all loaded |

`scrollWidth === clientWidth` at every width, so there is no hidden sideways
scroll. Elements inside marquees and snap scrollers are excluded from the
"escaping" count because they are intentionally outside a clipping ancestor.

---

## 3. Defects found and fixed in this phase

These were all visible in the screenshots and are now fixed; each root cause is
recorded because several were *not* what the symptom suggested.

1. **Every CTA rendered its label twice.** The hover "ghost" label was
   absolutely positioned against the button's padding box instead of the label
   row, so it painted inside the button's own padding. Fixed by making the
   label row the positioning context (12 px clipping window) with a real
   hover/focus slide.
2. **Editorial panel 1 was solid black.** The reveal animated `clip-path` on
   the container holding a lazy `next/image`, which removed the image from the
   intersection area — the image never loaded, and panel 1's animation never
   completed. Replaced with a cover that wipes upward: same motion, image loads.
3. **"Bag (0)" wrapped onto two lines.** The link inherited the stacked
   label/underline flex direction used by the other nav items.
4. **Product captions broke alignment** on long names, splitting category and
   price across lines. They are now grouped and right-aligned.
5. **New Arrivals left an empty grid cell** (5 products in a 2-column grid).
   The original pass trimmed to four; the current storefront instead uses one
   featured image beside four smaller cards, so no cell is left empty.
6. **Mobile hero CTAs had ragged widths** — now full-width rows.
7. **Review cards carried a hollow band** — content-sized, quote centred.
8. **Editorial portraits cropped heads** — subject-favouring `object-position`.

### Accessibility (axe-core)

`npm run a11y` reported 3 rule types / 100 nodes before; it now reports
**0 violations at 1440 and 360** (48 rule groups passing).

- **Contrast**, all measured, all now above their floor:
  - muted text on `--surface`: 4.25 → 4.87:1 (Bestsellers and Journal remap
    `--muted` to `--muted-on-surface`)
  - primary button label: bone on rust 4.27 → white on rust 4.91:1
  - gifting CTA copy: 3.03 → solid white 4.91:1
  - footer column headings: bone @45% 4.08 → @52% 5.09:1
  - Process statement unfilled state: ink @35% 2.27 → @48% 3.3:1
- **Keyboard**: the remaining horizontal scrollers are focusable regions *only while
  they actually overflow* (`useScrollRegion`), so desktop gains no dead tab stops.
- **Mobile menu**: Escape now closes it and returns focus to the trigger, page
  scroll locks while open, and the panel carries dialog semantics. Previously
  Escape did nothing.
- **Naming**: the Featured badge moved outside the media link so the link's
  `aria-label` matches its visible text.
- **Focus ring**: global 2 px rust ring — the UA default was invisible on the
  ink panels.
- Decorative text (the oversized Next Drop numeral, `aria-hidden`) is a WCAG
  1.4.3 "incidental" case and is counted separately rather than passed silently.

---

## 4. Performance (production build, 1440×900)

| metric | before | after |
|---|---|---|
| total transfer | 1,096 KB | **886 KB** |
| images | 492 KB | 492 KB |
| javascript | 213 KB | 213 KB |
| fonts | 371 KB | **161 KB** |
| FCP | 212 ms | **204 ms** |
| LCP | 1,576 ms\* | **208 ms** |
| CLS | 0.0948 | **0.0000** |

\* the earlier figure counted a below-the-fold image because the harness
scrolled before sampling; vitals are now read before the scroll pass.

- Removed every unused dependency (MUI, Emotion, Radix, react-spring, GSAP,
  Lenis, lucide, CVA) plus the dead `SmoothScroll`/`providers`/`theme` modules.
  Verified inert: **0 differing pixels** at 1440 and 360.
- Mona Sans instanced to the single width the design uses (wdth 75) and subset
  to Latin plus the punctuation in the copy: 300 KB → 90 KB. The weight and
  optical-size axes are kept on purpose — pinning `opsz` changed line metrics
  and moved the page by 179 px.
- Metric-matched fallback (`size-adjust: 60.4%`, measured against the real
  face) plus a font preload. The font swap was moving the hero headline and
  producing the 0.0948 CLS; it is now zero, including across a full scroll pass.

Remaining font payload is mostly Switzer, served by the Fontshare CDN (no npm
package exists, and no MIT-licensed mirror ships the woff2).

---

## 5. What is verified vs. what is not

**Verified:** responsive layout integrity at all six widths, no overflow or
clipping, no runtime errors, all fonts and images loading, WCAG AA via axe at
both DOM variants, keyboard access, reduced-motion behaviour, interaction
states, payload and Core Web Vitals, and that the structural refactors above
are pixel-inert.

**Not verified — blocked:** *pixel comparison against OVERDYE itself.* No
reference screenshots exist in the workspace or in Drive, and the live site
cannot be captured from this sandbox (only github/npm/pypi hosts are reachable,
and third-party screenshot APIs failed). Everything reproduced so far comes
from the Phase 1 audit of the reference's own CSS — token values, type presets,
breakpoints and component geometry — not from a visual diff.

Consequently these remain assumptions rather than measurements:

1. Exact hero composition at each width (the decorative wash image is an
   invented element flagged for review back in Phase 2).
2. Section vertical rhythm (120/96/64 px) and the gaps inside blocks.
3. Type scale as rendered — sizes are from the reference CSS, but line breaks
   depend on the substituted copy.
4. Hover/scroll easing curves and durations (spring values are estimates).
5. Marquee speeds (40 s announcement, 28 s strip).
6. Item counts per section and the review count (428 is a placeholder).
7. Image crops and treatments.

**Deliberate deviations from the reference, all forced by accessibility or
licensing, none of them silent:**

- Brand replaced with BATCH®; prose rewritten (approved).
- All imagery is generated placeholder work at the reference's dimensions
  (approved; stock photography was rejected as it arrives at 350–800 px with
  library licensing attached).
- Five color values adjusted, only where WCAG AA demanded it (listed in §3).
- Announcement items, prices, addresses, review quotes are invented filler.

---

## 6. Reproducing this report

```bash
npm run dev            # or npm start after npm run build
npm run verify         # six breakpoints -> audit/screens/*.png + report.json
npm run shots 1440     # per-section screenshots -> audit/screens/1440/
npm run a11y           # axe + interaction contract
BASE_URL=http://localhost:3100/ npm run perf
```

The Chromium these scripts drive needs `LD_LIBRARY_PATH` pointing at the
locally built NSPR/NSS (`/tmp/nssbuild/dist/.../lib`) in this sandbox; on a
normal machine with system NSS it runs as-is. Screenshots are gitignored.

---

## 7. Spec-conformance pass (added after the first verification round)

The Phase 1 audit records the reference's own CSS values per component. A new
`npm run conformance` asserts the build against them at 1920/1440/1200/1024/
810/809/390/360. It exposed uniform values where the reference has per-component
ones, all now corrected:

| item | was | now (reference) |
|---|---|---|
| section padding at ≤809 | 64 px everywhere | 72 px (except first block, 48 px) |
| first block under hero | 120 px | 64 px top only (48 px at phone) |
| category cards | 640 / 520 / 460 | 640 / 420 / 440, pad 24 / 18 / 20 |
| category grid at phone | snap scroller | Candles full width; Bowls & Jars / Soaps and Lights / Apparel in two-card rows, gap 12 |
| editorial duo | 24 px gap, pad 40 | removed from homepage after the text marquee by request |
| editorial heights | 860 / 680 / 560 | section no longer rendered |
| instagram tiles | square | desktop 300 / 338 px, 6 / 3 columns; mobile now uses a looping single-row slider with 220–320 px square images and 12 px gaps |
| review cards | bone bg, `ink-16` border, 460 min | transparent, 1 px ink border, 515 / 323 px |
| new arrivals at phone | snap scroller | current: full-width feature above four cards in 2 columns, gap 28 / 8 |
| process block | 140 / 110 / 72 | 120 / 96 / 72, stats gap 72 / 56 / 48 |
| grid tracks | `1fr` | `minmax(50px, 1fr)` — long product names were widening their own column |

The mobile Instagram slider is a later, user-requested change to the reference's
phone grid; the original three- and six-column layouts remain above 809 px.
Only the images move: the heading, follow link, supporting copy and hashtag stay
still. Hover or keyboard focus pauses the motion. Reduced-motion preference
stops the animation and leaves the six distinct images horizontally swipeable;
the duplicate animation group is hidden from assistive technology. The six
user-uploaded WebP images replace the old placeholders, so their former concept
badges and placeholder account handles no longer apply. Every image and the
section's follow link now open the supplied Gift Heritage Nepal Instagram profile.

Two defects the pass surfaced that were invisible in the screenshots:

- **Unequal product columns at 360 px** (`189px 131px`): `1fr` tracks may grow to
  min-content, so the longest product name set the column width. The reference's
  `minmax(50px, 1fr)` fixes it.
- **Crushed captions on phones**: at ~150 px per card the meta pair squeezed the
  title to a few characters. Card meta now stacks under the name at ≤809.

A second pass closed the remaining card-level gaps:

| item | was | now (reference) |
|---|---|---|
| new arrivals cards | `aspect-ratio: 2/3` (~1032 tall) | current: 688:976 desktop feature, 640px tablet / 460–600px phone; four 4:5 support cards |
| bestsellers cards | 5 columns, 2:3 images | **8 products max**, four desktop columns, 342×425; mobile keeps the compact 4:5 two-/three-column grid with the same 1 px slate border as desktop |
| product meta block | one shared layout | framed grid cards keep `pad 14 14 18` and clamped names; mobile Bestsellers use the reference's compact name / price / category stack |
| process stat cells | `padding-top: 24` | **`28 20 64 0`, gap 24** (810: 24 16 48 0; 390: 20 12 40 0) |

Product cards use a `variant` prop (`feature` | `arrival` | `grid`) rather than
one card stretched across all layouts. The five-card edit reuses an existing
catalogue item without changing stock, prices or SKU order.

A third pass closed the last three deltas:

- **Footer wordmark** now spans exactly **102%** of its container at every width
  (`51.3cqw`, derived by measuring the face: the word is 1.9883× its font-size
  wide). It was previously approximated with `clamp()` and filled only 47.7%.
  The glyphs also overhung their line box at `line-height: .78` and were being
  clipped by the footer edge; the wordmark now carries enough bottom padding to
  contain them.
- **Footer padding** follows the reference's `72 / 24 / 24` (64 and 56 at the
  smaller breakpoints), which is what stops the wordmark sitting flush.
- **Mobile menu** padding matches `.uod9f6` (`8 24 28`, `4 16 24` at phone).
- **Journal cards** carry the reference's 1px ink border.

`npm run conformance` is green on every metric it knows — including a new guard
that asserts the wordmark stays at 102% — axe reports 0 violations at 1440 and
360, and no width has overflow or console errors.

### Deliberate deviation: the hero

The audit describes the reference hero (`.14oesck`) as ink-backed, 100vh, with a
full-bleed image behind a 35→100% gradient and content anchored bottom-left. The
build instead uses a bone-backed typographic hero with a faint decorative wash.

**Decision (2026-12-17): keep the typographic hero.** The Phase 2 mapping was
approved with this composition, and the owner chose to treat that approval as
authoritative rather than switch to the audit's structure. This is the one
structural difference from the reference that is intentional, not an oversight.


## 8. From one page to a site

The homepage shipped as a single route. An audit of its own links found **78 of
82 anchors were `href="#"`** — every nav item, footer link, product card and
CTA jumped to the top of the page. Screenshots cannot catch that, which is why
it survived four visual passes.

### Routes

| route | contents |
|---|---|
| `/` | homepage with product, category, marquee and gifting sections |
| `/shop` | 16 products, category + "new in" + gift filters — `?category=`, `?filter=new`, `?filter=gift`; phone-only cards about 35% shorter |
| `/collection` | the original framed product cards, filterable by collection via `?category=` |
| `/occasions` | the same product cards, filterable by gifting edit via `?occasion=` |
| `/shop/[slug]` | 16 product pages: gallery, size picker, specs, related |
| `/journal`, `/journal/[slug]` | index + 3 articles |
| `/about` | brand story and studio details |
| `/help` | shipping & returns and contact details; links to the separate contact form; no size guide |
| `/contact` | native FormSubmit contact form, plus direct-email fallback; recipient must activate FormSubmit once |
| `/legal/privacy`, `/legal/terms` | separate, concise privacy and shopping terms pages |
| `/bag` | cart contents, quantity controls, subtotal, shipping threshold |
| `404` | branded, with routes back into the catalogue |

### Behaviour

- **Chrome moved into `app/(site)/layout.tsx`**, so a new page cannot forget the
  header, footer or cart.
- **The bag is real**: a module-level store read through `useSyncExternalStore`,
  persisted to `localStorage`. `add / setQty / remove / clear`, live header
  count, free-shipping threshold. Server snapshot is empty, so nothing mismatches
  on hydration — the first attempt used context + an effect and tripped
  `react-hooks/set-state-in-effect`.
- **Customer orders stay private**: anonymous Payload REST requests cannot read
  or create orders (403). The validated checkout route still saves orders through
  the server-side Local API; payment proofs remain staff-only.
- **Product cards link to their product**, and the quick-add bar is now a real
  button. It could not stay inside the card link (button inside anchor is
  invalid), so card and button share a positioned wrapper that clips the slide.
- **Internal links navigate client-side** via `motion.create(Link)`; the hover
  springs were built on `motion.a`, which forced a full page load.

### Verification

| check | result |
|---|---|
| dead anchors, every route (prod build) | **0** (was 78 of 82) |
| routes responding | 13/13 · 200, unknown path 404 |
| console errors, prod | none |
| axe, `/shop` `/shop/[slug]` `/about` `/bag` | 0 violations |
| homepage layout at six widths | unchanged, 0 offenders |
| add-to-bag → header badge → `/bag` | header shows (1), bag renders 1 line |

`scripts/page-shots.mjs` captures the inner routes at any width for visual review.


## 9. QA sweep across every route

The earlier passes verified the homepage thoroughly and the inner pages only by
spot check. `npm run qa` closes that gap: it reads the route list from the
build's own `/sitemap.xml` (so a new page cannot be missed), then for each of
**27 routes × 4 widths** (360 / 768 / 1440 / 1920) checks status, page overflow,
offending elements, console errors, page errors and failed requests; once per
route it checks one `<h1>`, a unique title, a description, an OG image, `lang`,
missing `alt` text and broken images, and runs axe.

`npm run qa:flows` covers what a page scan cannot see: cart add / increment /
remove / persistence, mobile-menu open, scroll lock, Escape, focus return,
gifting links, the absence of the retired signup, and internal-link integrity.

### Defects the sweep found

| defect | where | fix |
|---|---|---|
| **two `<h1>`s per page** | every product page — `PageHead` hard-coded `<h1>` and was reused for the "you might also like" band | `PageHead` gained `level` and `size`; the band is now an `<h2>` section head |
| **links with no accessible name** | journal cards — a link wrapping an image with `alt=""` | `aria-label` on the card image link |
| **duplicate page title** | `/bag` had no metadata (client component) | split into a server page exporting metadata + a client `BagView` |
| **default Next 404, not the branded one** | unmatched URLs — `(site)/not-found.tsx` only catches `notFound()` inside the group | added `(site)/[...rest]` catch-all, so unknown URLs render the branded 404 with chrome |
| **soft 404s** | unknown product/article slugs returned **200** because the PPR shell is already sent | middleware labels unknown detail URLs `X-Robots-Tag: noindex` (the status cannot be corrected from a page) |
| **404 title was the site default** | `not-found.tsx` cannot export metadata | React 19 `<title>`/`<meta>` inside the not-found component |

Two harness bugs were fixed as well: a `304` was being counted as a wrong
status, and axe was run on mid-animation frames (opacity transitions read as
contrast failures) — QA now emulates reduced motion so it audits the settled DOM.
One axe finding remains by design: the ghost drop numeral in Next drop is
`aria-hidden` decoration at 14% opacity, exempt under WCAG 1.4.3, so the sweep
excludes `aria-hidden` nodes from the contrast check only. Nothing else is
excluded anywhere.

### Result

| check | result |
|---|---|
| routes clean (status, overflow, console, requests) | **27/27** at 360, 768, 1440, 1920 |
| axe (WCAG 2.1 A/AA) per route | 0 violations |
| one `<h1>`, unique title, description, OG image | all routes |
| interaction checks | **14/14** |
| internal links | 31/31 resolve |
| perf, inner routes | FCP 124–152 ms, LCP 124–160 ms, **CLS 0.0000** |


## 10. Rebrand: Gift Heritage Nepal

The design system and page structure were built for a placeholder streetwear
brand; the site was then adapted for **Gift Heritage Nepal**, a Bhaktapur studio
with hand-poured candles, selected aesthetic bowls and premium candle jars,
soaps, lighting and apparel. This is a historical design audit: the earlier
demo catalogue and imagery were corrected later. Current bowl and candle-jar
visuals are illustrative concepts, not confirmed product photographs.

### Content

- **Brand**: name, legal entity (Gift Heritage Nepal Pvt. Ltd.), email,
  Instagram handle, hashtag (`#GiftHeritageNepal`), city and studio address.
- **Categories**: five — Candles, Bowls & Jars, Soaps, Lights, Apparel — replacing
  Tees / Longsleeves / Multipacks.
- **Catalogue**: 16 products with slugs, per-category copy, specs and prices in
  **NPR** (`Rs 1,850`), replacing £ pricing.
- **Copy**: hero ("Crafted for Giving"), announcements, marquee,
  process ("Made by hand"), reviews (Nepali names and cities), journal
  (3 new articles), Instagram, gifting CTA, footer, about, help,
  legal and 404.
- **Help**: delivery and returns now reflect checkout's actual rate (free over
  Rs 5,000, Rs 150 otherwise within Nepal); the contact overview links to the
  separate form. Apparel sizing remains on the product page.

### Structure this forced

- **Sizes are conditional.** `BuyPanel` now skips the picker for one-size
  products; previously every product demanded a size.
- **Currency is parsed, not assumed.** `parsePrice` / `formatPrice` and
  `FREE_SHIPPING_THRESHOLD` / `SHIPPING_FEE` live in `data/site.ts`; the bag no
  longer hard-codes `£`.
- **Five category cards in a three-column grid** left an empty cell, so the grid
  became 6 columns with spans: three across, then the final two widen. Below
  810px Candles leads at full width; Bowls & Jars / Soaps and Lights / Apparel
  form two side-by-side rows.
- **The footer wordmark is measured, not guessed.** Its `cqw` factor is derived
  from the rendered width of the string, so it still spans exactly 102% after
  changing from "BATCH" to "GIFT HERITAGE" (51.3cqw → 24.15cqw). It also needed
  `white-space: nowrap`, or the two-word mark wrapped onto two lines.

### Imagery

The first demo used generated product imagery. The original candle, bowl and
plate visuals were subsequently retired because they suggested unsupported
materials. Their current replacements are explicitly labelled non-ceramic
illustrative concepts; they do not establish actual materials, stock or makers.
Apparel products keep the existing garment photography.

**Known gap:** the per-turn image budget stopped at 10, so **string lights, a
salt lamp and photography for retro shirts, trousers, joggers and shorts are not
yet shot**. Lighting currently has one product and apparel is tees/longsleeve;
those pieces need images before they can be listed.

### QA after the rebrand

| check | result |
|---|---|
| `npm run qa` | **29/29 routes** clean at 360/768/1440/1920, axe 0 violations |
| `npm run qa:flows` | current suite: cart, menu, gifting CTA, retired signup absent, links |
| `npm run conformance` | pass (wordmark re-measured) |

Two accessibility defects surfaced from the rename and were fixed:

- the nav logo's `aria-label` said "Gift Heritage Nepal home" while the visible
  text was "GHN" — a WCAG 2.5.3 label-in-name failure; the label now contains
  the visible words.
- the 404's `<title>` rendered **empty** because it was given mixed children
  (`Page not found — {brand.name}`); a single template string fixes it.
