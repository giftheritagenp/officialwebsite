# Mobile / iOS performance

> **Update (2026-12):** the storefront now runs `images.unoptimized: true` in
> `next.config.ts`, so every product photo is delivered byte-for-byte as
> uploaded — original quality, no AVIF/WebP re-encode, no width renditions.
> That was a deliberate product decision that supersedes the optimizer setup
> described under "What changed" below; the optimizer-era measurements stay
> here for reference. Every other fix in this document (the `requestAnimationFrame`
> loop, React scroll renders, `priority` misuse, hover photos on touch, motion
> wrappers) is still in effect. Note that with `unoptimized` the `sizes`
> attributes on `<Image>` no longer select anything — they are kept only for
> the day optimization is turned back on.

The storefront is a long, image-led page. On a desktop the first version looked
fine; on an iPhone it was slow, janky and hot. This document records what was
measured, what caused it, what changed, and how to keep it from coming back.

Reproduce the numbers with a production build:

```bash
npm run build
npm run start -- --port 3100          # or: npx next start -p 3100
BASE_URL=http://localhost:3100/ npm run perf:ios
```

`npm run perf:ios` drives a headless Chromium configured as an iPhone
(390 × 844, DPR 3, touch), throttles the CPU to a mid-tier phone (4×), applies
a 16 Mbps / 100 ms 4G profile and reports:

- transfer weight (total and images) plus the largest renditions
- FCP / LCP / CLS
- main-thread task, script, style and layout time
- frame pacing, long tasks and dropped frames while scrolling the whole page
- whether the page keeps requesting animation frames while at rest

## What was wrong

1. **Full-resolution photos on a phone.** `images.unoptimized` was on, so every
   CMS upload was sent byte-for-byte. A 3024 × 4032 phone photo (≈ 0.85 MB,
   12 megapixels) was used for a 281 px card. The homepage pulled ~10 MB and
   decoded dozens of 12 MP images — iOS Safari has a much smaller image-decode
   memory budget than desktop browsers, so it drops frames, evicts and
   re-decodes, or discards images entirely.
2. **A permanent `requestAnimationFrame` loop.** The New arrivals slider ticked
   at 60 fps for the whole visit, on and off screen, writing a transform and a
   CSS variable every frame.
3. **React re-render on every scroll frame.** The "process" statement derived
   its word fill from `useState`, so every scroll frame re-rendered the
   paragraph. Measured style recalculation during a scroll was the single
   largest main-thread cost on the page.
4. **Below-the-fold images preloaded as `priority`,** competing with the hero
   for bandwidth and decode time.
5. **Two `<Image>` nodes per product card** (a cross-fade "hover" photo) even on
   touch devices that can never hover — double the image requests and decode.
6. **Framer Motion wrappers on plain chrome.** Every nav link, footer link,
   button, text link and product link hydrated a Motion component to animate a
   1 px underline or a label slide that is expressible in CSS.
7. **Four identical copies of the slider track** (~20 slides in one composited
   layer) plus permanent `will-change: transform`, and off-screen CSS marquees
   that kept animating.

## What changed

- `next.config.ts`: image optimization is on with AVIF → WebP, phone-aware
  `deviceSizes`/`imageSizes`, a 7-day rendition cache and `remotePatterns` for
  Vercel Blob uploads. Stored originals are untouched (see
  `src/collections/Media.ts`); only the rendition served to the browser changes.
  `sharp` moved to `dependencies` because the optimizer needs it at runtime.
- `NewArrivals.tsx`: the animation loop stops as soon as the strip settles,
  pauses with the tab, and resumes from scroll/visibility events. It only
  writes the DOM when a value actually changed. The track holds two sets
  instead of four. The section is now *pinned*: it sticks under the header for
  a measured length of scroll while the cards slide sideways, so scroll drives
  the strip directly rather than through a free-running loop. The pin is
  measured, not hard-coded, and is dropped (plain swipeable strip, no JS
  animation) on reduced-motion devices and when the panel is too short for the
  cards to fit.
- `Process.tsx`: word colours are written directly to the nodes, only while the
  section is in view and only when the active word changes. No React state per
  frame.
- `ProductCard`: the hover photo is `display: none` under `(hover: none)`, so
  touch devices never fetch or decode it.
- `Button`, `TextLink`, header nav and footer links are plain anchors with CSS
  hover/focus transitions (the desktop visuals are unchanged).
- `usePauseOffscreen` pauses the strip and Instagram marquees while they are
  off screen and releases their compositor layers.

## Measured result

Same production build, same fixture catalogue (10 products with 3024 × 4032
photos), iPhone 390 × 844 @3×, CPU ÷4, 16 Mbps: 

| Metric                        | Before        | After         |
| ----------------------------- | ------------- | ------------- |
| Transferred (homepage)        | 10.4–10.8 MB  | 1.6 MB        |
| Images                        | 10–10.4 MB    | 1.1 MB        |
| Largest image                 | 870 KB        | 81 KB         |
| Load (wall clock, 4G)         | 5.4–5.5 s     | 4.06 s        |
| LCP                           | 0.94–1.40 s   | 0.79–0.80 s   |
| Idle `requestAnimationFrame`  | 120 / 2 s     | 0 / 2 s       |
| Scroll average FPS            | 17–18         | 43–45         |
| Scroll p95 frame              | 136–297 ms    | 53–57 ms      |
| Worst frame                   | 503–1126 ms   | 104–138 ms    |
| Frames > 100 ms               | 11–14         | 2–3           |

(Absolute numbers depend on the host machine; run `npm run perf:ios` before and
after a change and compare, rather than trusting a single run.)

Vercel runs the Image Optimization API for these renditions, so images count
towards the plan's image-optimization allowance. Every width used by a `sizes`
attribute becomes one cached rendition; keeping `sizes` accurate (and not
listing widths the layout never uses) keeps that set small.

## Guardrails

- Keep `sizes` on every `<Image>` accurate — it is what selects the phone
  rendition. A missing `sizes` on a `fill` image falls back to `100vw`.
- Do not mark below-the-fold images `priority`; only the hero/LCP image should
  preload.
- Do not drive React state from scroll; write to the DOM, and only in view.
- If a section animates continuously, pause it with `usePauseOffscreen`.
- `npm run perf:ios` exits non-zero only on harness errors — read the report.
