# Overdye reference audit — confirmed data (extracted from live site)

## Colors (design tokens, from injected CSS `body{--token-*}`)
- `--token-gnT6aLJsl: #f1efea` — bone (page background, usage 51%)
- `--token-zsX7diNQI: #0e0e0e` — ink (text + dark surfaces, usage 37%)
- `--token-Rnau8HIW8: #6b6862` — muted grey text
- `--token-Z0MG3zm9r: #0e0e0e` — ink (duplicate)
- `--token-xQTr_EQth: #e4e1da` — surface/line (usage 4.7%)
- `--token-Jvrj8piI7: #fff` — white
- `--token-sQanZ7u2V: #c8431c` — rust accent (usage 7.3%)
- `--token-rme8yve82: #0e0e0e59` — ink @35% alpha
- microlink brand: colorScheme light; palette usage F1EFEA .51 / 0E0E0E .37 / C8431C .073 / E4E1DA .047 / FFFFFF .001

## Typography (brand scale + CSS presets)
- H1 preset (`1qcoect`): "Mona Sans Variable" — variation axes `wdth 75, wght 800`; font-weight 400 (variable); size 168px ≥1440 (and1200–1439 same until proven), 112px @810–1199, 64px ≤809; line-height .86em; letter-spacing -.01em; text-transform uppercase
- H2: Mona Sans Variable 64px / LH 58.88 (0.92) / LS 0 (brand scale)
- H3: Mona Sans Variable 36px / LH 36 (1.0) / LS 0
- Lead (`sb9g93`): Switzer 15px, LH 1.55em, LS 0, color ink (17px→15px responsive on one preset `1cds03x`: 18px desktop, 17px mobile)
- Body/label (`1pxyu5k`): Geist Mono 12px, LS .02em, LH 1.3em, UPPERCASE; 11px ≤809
- Brand scale h1 168/LH144.48/LS-1.68; h2 64/58.88/0; h3 36/36/0; lead Switzer 15/23.25; body Geist Mono 12/15.6/.24
- Fonts loaded: Mona Sans Variable (400 var), Bricolage Grotesque (800 + var 200–800), DM Sans 400, Switzer 400/500 (self-host Fontshare), Geist Mono 400, Inter 400/700 (fallbacks)

## Layout
- maxWidth 1440; section container `.1i1kyaz`: max-width 1440px, padding 120px 24px, gap 40px
- Spacing scale [3,4,10,12,14,18,24,40]; radius scale [10,11]; radius on buttons = 0
- Shadows (3): `0 0 0 1px inset #000000`, `0 .6px 1.57px -1.5px #0000002B, 0 2.29px 5.95px -3px #00000024, 0 10px 26px -4.5px #00000005`
- Breakpoints (official marketplace + CSS): 4 breakpoints 390 (base/phone ≤809.98), 810 (810–1199.98), 1200 (1200–1439.98), 1440 (≥1440)
  - `@media(min-width:1440px)`, `@media(min-width:1200px) and (max-width:1439.98px)`, `@media(min-width:810px) and (max-width:1199.98px)`, `@media(max-width:809.98px)`
  - Framer root wrapper `.framer-tjzqY.framer-72rtr7 { width:1200px }` @1200–1439, `{width:810px}` @810–1199 (fixed-width breakpoint canvases)
- Cards (category/insta, `.1k1fe1p` etc.): bg ink `--token-zsX7diNQI`, height 300px (250px @≤1439 media), padding 16px, content bottom-left (`place-content:flex-start flex-end`), overlay gradient `linear-gradient(#0e0e0e00 60%, #0e0e0e80 100%)` pointer-events none, inset 0
- Instagram grid `.ge3io4`: `display:grid; grid-template-columns:repeat(6,minmax(50px,1fr)); gap:0`
- Rust section `.s6i0zq`: background `var(--token-sQanZ7u2V)` (#c8431c) full-bleed
- Text column `.1ddv2xy`: max-width 520px, pre-wrap
- @1200–1439: heights 1000/800/720/560/300→250/600min; @810–1199: hero stacks `flex-direction:column`, `padding:0 20px 116px`, `gap:28px`, `gap:32px;padding:0 20px`, section paddings `96px 0 0`, `56px 0 0`, items `width:100%`

## Components (brand)
- Button primary: bg #C8431C, color #F1EFEA, radius 0, padding 17px 26px, font-size 12, weight 400, no border
- Button secondary: bg #FFFFFF, color #0E0E0E, radius 0, padding 17px 26px, font-size 12
- Motion tokens: durations [150,400]ms, easings [ease-out]

## Motion (Framer marketplace official description)
- Character headlines (per-char reveal), image reveals, scroll-filled statements
- In-view entrances on every section; stat numbers count up from 0
- Spring hovers on every link, button and card
- Announcement bar = infinite marquee (text duplicated 2× in DOM)
- SSR shows counters at 0 (0gsm/0dye/0 pieces; 0.0 rating) → count-up on view
- Stats real values (from search index): 280 gsm, 2 dye baths, 1,200 pieces/drop, 30 days; rating 4.9

## Assets (framerusercontent.com, exact dims from URLs)
(see markdown structure fetch — all product/lookbook/journal/instagram images with width/height params)
- OG/logo: images/SELc1SSI2F73jbeJrHTzqbVUQM.jpg (512×513)
- Hero: images/4N9Z3o97mKMcOrFUyA5aM0llkzY.jpg?width=2400&height=3619

## Page structure (12 sections + nav + footer, from content extraction)
1. Announcement marquee (5 messages, ✦ separators, duplicated)
2. Nav: Shop Drops Lookbook Journal About | OVERDYE® | Help Stockists Bag (0) — first data-framer-name = "Navigation"
3. Hero: image, "( Drop 07 — Fade Theory )", H1 "Built to fade.", CTAs "Shop the drop →" (primary, double text = hover swap), "Explore the drop →", meta row FW26/Chapter 03 · 280gsm cotton · Pigment-dyed twice · Made in small batches
4. New arrivals: "( Just landed )" + H2 + "Shop all new →" + 5 product cards (featured first: Pigment Box Tee Chalk, overlay "( Featured )")
5. Find your fit: "( Shop by category )" + H2 + 3 category cards (Tees/Longsleeves/Multipacks) with "( Shop )" label, desc, "Shop now →"
6. Marquee strip: "Garment-dyed in small batches ✦ Built to fade ✦ 280gsm or nothing ✦"
7. Two editorial cards: Drop 07 — Fade Theory / Lookbook — After Hours (H3 + link)
8. Bestsellers: "( Most worn )" + H2 + 10 product cards (2-col grid? cards have "View product →" hover)
9. The process: "( The process )" + big statement + 4 count-up stats
10. Reviews: "( Reviews )" + H2 "Worn, washed, rated." + 4.9/0+ stats + 6 review cards (★★★★★, quote, name, city, Bought:)
11. Lookbook Chapter03: full-bleed image + "After hours" + copy + CTA
12. Journal: "( Style notes )" + H2 + "All guides →" + 3 article cards (category, read time, title, excerpt)
13. Instagram: "( @overdye.studio )" + H2 "Worn in the wild" + 6 tiles (6-col grid)
14. Next drop: RUST section "( Drop 08 — Concrete Garden )" + H2 "Next drop. 300 pieces. No restock." + waitlist CTA
15. Newsletter: "( Newsletter )" + "Get the drop before it drops." + form (Join the list / email) + "No spam."
16. Footer: Shop (All products, New arrivals, Drops, Next drop) / Brand (About, Lookbook, Journal, Stockists) / Help (Help & FAQ, Size guide, Contact, Shipping & returns) / Follow (Instagram, TikTok, YouTube, Pinterest) / Studio (Unit 4, 218 Hackney Road, London E2 7SJ, hello@overdye.co) / OVERDYE © 2026 Overdye Supply Co. / Privacy Terms

## Tech
- Framer SSG (server: Framer/4ef7f18, ssg optimized), HTML 45KB brotli
- Shopify storefront via Frameship plugin (myshopify overdye-framer-template)
- Fonts self-hosted on framerusercontent + Google fonts gstatic
- No external CSS/JS files — all inline `<style>` + inline module scripts

## CSS component map (extracted from style tag, chunks 0,6-22 of 23; chunks 1-5 = standard Framer base boilerplate)

### Layout template `.98pQk` (wd8kw0)
- bg: var(--token-gnT6aLJsl) BONE, column, w100%
- fixed header `.xk0q69-container`: position fixed, z-index 10, top 0, left 50%, translateX(-50%), w100%
- header spacer `.1r259zp`: height 88px
- footer container order 1003; bottom-fixed widget order 1004
- Page root `.tjzqY .72rtr7`: width 1440, height 5200px, background-color #fff, overflow clip  ⚠ VERIFY: white canvas vs bone — needs visual check
- SSR inline: `:root body{background:var(--token-gnT6aLJsl)}` then `html body{background:rgb(255,255,255)}` (bone wins by specificity)

### Navigation `.FzW3G` (header component)
- root `.2s80c2`: column, width 1440 (variants: 810 / 390)
- announcement `.ipt9g2`: height 32px, row; inner `.3as0dc`: flex-1, gap 56px, center
- nav bar `.3qedyy`: height 56px, row center w100
- inner `.190x5t2`: flex-1, max-width 1440, padding 0 24px, gap 24, h100%
- left links `.a6hq6t`: flex-1, gap 28
- right `.43i3pp`: flex-1, justify-content flex-end, gap 28
- burger `.n5hm0q`: cursor pointer, flex-1 gap 10; icon `.1p1wzdn`: width 20, gap 5, two 2px bars
- mobile menu panel `.uod9f6`: column, padding 8px 24px 28px (≤810: 4px 16px 24px); rows `.x8nkhb` gap 24 pad 20 0 0
- backdrop `.2g7zfw`: height 100vh, pointer-events none, absolute top 0 (pointer-events auto in open variants)
- variants: `193gkz5` (810, h88), `5bayvf` (390, h88), `jvdh6z`/`1fi53zl` = menu-open (overflow visible)
- total header height 88px (32+56) all breakpoints

### Hero
- `.14oesck`: bg INK, height 100vh, min-height 620px (1200–1439: min 600; 810–1199: min 640; ≤809: min 600), content bottom (flex-end)
- full-bleed img `.4igxo1` absolute inset 0; gradient `.2e85mq` linear-gradient(#0e0e0e00 35%, #0e0e0e99 100%)
- content `.fo4eze`: z-1, row, bottom-left, gap 40, max-w 1440, padding 0 24px 120px (810: column, pad 0 20 116, gap 28; 390: column, pad 0 16 160, gap 28)
- text block `.iduqb2`: column gap 22 (390: w100)
- CTA row `.l65s69`: row gap 28 (390: column gap 18)
- meta `.1owncrd`: column gap 6, align-end (390: w100 align-start)

### Sections
- container standard `.quv6mh/.1msfnpi/.1i1kyaz/.1clg6gg/.xawbz1...`: max-width 1440, padding 0 24px (810: 0 20px; 390: 0 16px)
- `.1958p9f`: pad 64px 0 0 (first section after hero; 390: 48px 0 0)
- `.qn8s30/.cv7flx`: pad 120px 0 0, gap 40 (810: 96 0 0 gap 32; 390: 72 0 0 gap 28)
- `.1s3bba0/.10cgf8o`: pad 120px 0, gap 40 (810: 96 0 gap 32; 390: 72 0 gap 28)
- `.74k1z1` (reviews): pad 96px 0, gap 28 (810: gap 24; 390: pad 72 0 gap 24)
- `.17ywahc` (process): max-w 1440, pad 120px 24px 0, gap 72 (810: 96 20 0 gap 56; 390: 72 16 0 gap 48)
- section header rows `.1jrnbun/.1z0j23b/.xawbz1`: row, space-between, align-end; title col `.n2s6ng` gap 16; (810+: some column gap 20/16)
- `.1i1kyaz` (rust waitlist container): max-w 1440, pad 120px 24px, gap 40 (810: 96 20 gap 32; 390: 72 16 gap 28)

### Grids
- new arrivals `.1uj8cfl`: grid 2 cols `repeat(2,minmax(50px,1fr))`, gap 16 (390: gap 28px 8px — still 2 col)
- categories `.7o5oyb`: grid 3 cols, gap 16 (810: gap 12; 390: 1 col gap 12)
- stats `.gvy2g1`: grid 4 cols, border-top 1px solid ink; cells pad 28px 20px 64px 0, gap 24 (810: 2 cols, pad 24 16 48 0; 390: 2 cols, pad 20 12 40 0)
- journal `.10hek9y`: grid 3 cols, gap 40px 16px (810: gap 32 12; 390: 1 col gap 36 0)
- instagram `.ge3io4`: grid 6 cols `repeat(6,minmax(50px,1fr))`, gap 0 (810: 3 cols; 390: 2 cols)
- editorial duo `.1xuymga`: row gap 1px (390: column) — two cards flex 1

### Cards
- product `.1dhrf8s`: height 976px, pad 28, gap 8, content bottom-left, gradient bottom 50% `#0e0e0e00→#0e0e0e8c` (810: h640; 390: h460 pad 20)
- product grid card `.UcFSE`: width 340px; image `.1dnvzzv` h425; badge `.1rm93g3` abs top12 left12 pad 5px 8px; hover bar `.139a53v` abs bottom12 l/r12 pad 13px 14px row space-between; info `.1pia8mz` pad 14px 14px 18px gap 12; name col gap 4 min-h 54, 2-line clamp; variant `eu96rt` w180 img h225 (mobile), meta col gap 6 pad 10 10 14
- category `.162k2r2`: bg INK, h640, pad 24, gap 10, gradient 45% `#0e0e0e00→#0e0e0e99` (810: h420 pad 18; 390: h440 pad 20)
- editorial `.1llo1qr/.1yts8z0`: bg INK, h860, flex 1 (row), pad 24, gap 10, gradient 55% (810: h580 pad 20; 390: w100 h540 pad 16)
- lookbook `.gxmmdk`: bg INK, h900, gradient 40% (810: h720; 390: h640); content `.j4ojme` row space-between align-end pad 0 24 32 (390: column gap 24 pad 0 16 24); right col `.10t0qm5` w320 gap 20 (810: w280; 390: w100)
- review `.1p6yp8w`: w340 h515, border 1px solid ink all sides, transparent bg (810: w300; 390: w260 h323) — horizontal scroller `.15fotud` row gap 16 pad 0 24 overflow-x auto (810: gap 12 pad 0 20; 390: gap 12 pad 0 16)
- journal card `.rpl13d`: w400 h340, bg BONE, border 1px ink, pad 28, space-between (810: w360 h320 pad 24; 390: w300 pad 24) — scroller `.qtlt9o` row gap 16 pad 8 24 (810: gap 12 pad 8 20; 390: gap 12 pad 8 16)
- journal image `.aoz77`: bg SURFACE #e4e1da, h360 (810: h200; 390: h260)
- insta tiles `.1k1fe1p` etc: bg INK, h300, pad 16, gradient 60% `#0e0e0e00→#0e0e0e80` (810: h338 pad 12; 390: h244 pad 12)

### Components
- button `.8jy19`/`.kXa4b`: row, gap 10, padding 17px 26px, cursor pointer; label swap `.1q8wo0g`: h12px, column, overflow clip — hover variant justify-content flex-end (text slides up); 2 stacked labels + arrow text node
- text-link `.mPybP`/`.0VVvX`: column gap 3 (0VVvX: pad 4px 0 0), row inner gap 8, underline `.rum0as/.n8y441`: width 0 height 1px → hover variant align-self stretch width auto (grows left→right)
- list row `.DPHax`: w760, row gap 16, pad 16px 0; index col w32; text flex-1; arrow
- bag panel `.v6WR1 .9el63m-container`: 440px × 800px slide-out (Frameship/Shopify)
- newsletter input `.1z7gm7`: h52, Switzer 15px, pad 0, focus border transparent 1px
- footer `.nDt6n`: root w1440; `.ara3lt` col gap 56 max-w1440 pad 72px 24px 24px (810 var: gap 48 pad 64 24 24; 390: gap 40 pad 56 16 20); `.f2ny24` row gap 48 align-end (variants: column gap 32); link groups `.1xosgd3` flex-1 col gap 14 (810: w180; 390: w160, wrap gap 36 16); divider `.rhiwpu` h1 w100; wordmark `.5vrjhy` row pad 0 11 0 0 + `.q88pxu` w102%; bottom bar `.17etmbo` row space-between pad 16 0 0 (390: column gap 14); legal `.rltmrg` row gap 24
- stats statement `.1ntei0a`: row gap 40 (810: column gap 24; 390: column gap 18); label `.1qacyzz` w240 (mobile: auto/pre)

### Type presets (all uppercase where noted; Mona Sans = axes wdth 75 wght 800, weight 400 var)
| preset | family | desktop | 810–1199 | ≤809 | LH | LS | notes |
|---|---|---|---|---|---|---|---|
| 1qcoect h1 (hero) | Mona Sans Var | 168px | 112px | 64px | .86em | -.01em | uppercase |
| m0lrjm h1 (alt) | Mona Sans Var | 104px | 76px | 48px | .9em | -.005em | uppercase |
| 19l9h00 h2 | Mona Sans Var | 64px | 48px | 36px | .92em | 0 | uppercase |
| fsmppp h3 | Mona Sans Var | 36px | 30px | 26px | 1em | 0 | uppercase |
| 1cds03x lead-lg | Switzer | 20px | 18px→ | 17px | 1.45em | -.005em | body case |
| sb9g93 lead | Switzer | 15px | 15px | 15px | 1.55em | 0 | body case |
| 1vofddc small | Switzer | 13px | 13px | 13px | 1.5em | 0 | body case |
| 1xnefii meta | Switzer 500 | 13px | 13px | 12px | 1.3em | .03em | uppercase |
| 1epe01m label | Switzer 500 | 12px | 12px | 11px | 1.2em | .06em | uppercase |
| rlqep7 btn | Switzer 500 | 12px | 12px | 12px | 1em | .08em | uppercase |
| 1pxyu5k mono label | Geist Mono 400 | 12px | 12px | 11px | 1.3em | .02em | uppercase |

### Media query structure (exact)
- `@media (min-width:1440px)` — desktop default (base styles = ≥1440)
- `@media (min-width:1200px) and (max-width:1439.98px)` — laptop: root canvas w1200; heights 1000/800/720/560/250/600min
- `@media (min-width:810px) and (max-width:1199.98px)` — tablet: root w810; hero stacks col; pad 20px
- `@media (max-width:809.98px)` — phone: root w390; pad 16px
- hidden utilities: `.hidden-*{display:none!important}` per range (responsive visibility toggles)

### Interactions (confirmed from CSS/structure)
- button hover: stacked-label vertical swap (12px clip window), Framer variant, spring per marketplace
- link hover: 1px underline grows (width 0 → stretch)
- nav mobile: burger opens full menu (backdrop 100vh, panel pad), root variants per breakpoint
- product card: hover bar "View product →" (abs bottom), image swap on hover (2 imgs stacked inset 0 — second img in content: model shot)
- carousels: reviews + journal = horizontal scroll (`overflow auto hidden`, hidden scrollbars)
- form: newsletter input h52, focus states via Framer input vars
- count-up stats start at 0 in SSR (animate on view)
- marquee: announcement text duplicated 2× in DOM (infinite loop, JS-driven; speed not in CSS ⚠)

### Motion tokens
- durations [150ms, 400ms], easing [ease-out] (microlink brand.layout.motion)
- marketplace: character headlines, image reveals, scroll-filled statements, in-view entrances, stat count-ups, spring hovers on links/buttons/cards
- will-change hints: `var(--framer-will-change-effect-override, transform)` on image/CTA elements
- exact spring params + marquee speed + appear thresholds = inside inline JS (not extractable via available tooling) ⚠ flag
