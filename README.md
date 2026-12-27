# giftheritagenp Official Website

Official website built with **Next.js (App Router) + TypeScript + Tailwind CSS**.

## Stack

### Animations
| Library | Package | Notes |
|---|---|---|
| Framer Motion | `framer-motion` | React layout/entrance animations, `whileInView`, AnimatePresence |
| GSAP | `gsap` | ScrollTrigger, timelines, text effects |
| Lenis | `lenis` | Smooth scrolling — wired to GSAP's ticker via `src/components/SmoothScroll.tsx` |
| React Spring | `@react-spring/web` | Physics-based animation alternative |

### UI
| Library | Package | Notes |
|---|---|---|
| Material UI | `@mui/material` + `@mui/icons-material` | Theme in `src/app/theme.ts`, providers in `src/app/providers.tsx` |
| Radix UI | `@radix-ui/react-*` | Headless primitives (dialog, dropdown, tooltip, accordion) |
| Lucide React | `lucide-react` | Icons |
| UIverse | *(copy-paste)* | No npm package — components go in `src/components/uiverse/` (see its README) |
| Class helpers | `clsx`, `tailwind-merge`, `class-variance-authority` | `cn()` helper in `src/lib/utils.ts` |

## Admin & CMS

The site ships with a **Payload CMS 3** admin at `/admin` (SQLite locally, or
PostgreSQL on Vercel — run in the same Next app). The project contains **no
demo content**: products, collections, occasions, journal posts, media and
discounts are created in the admin. See [docs/cms.md](docs/cms.md) for setup,
the admin bootstrap, the product form, code-snippet injection, discounts and
the QA scripts. CMS uploads are stored in **Vercel Blob** object storage on
Vercel — see [docs/vercel-blob-storage.md](docs/vercel-blob-storage.md) for the
one-time dashboard setup (`BLOB_READ_WRITE_TOKEN`).

## Getting started

```bash
npm install      # install dependencies
npm run dev      # start dev server on http://localhost:3000
npm run build    # production build
npm run lint     # eslint
```

## Search and AI discovery

The storefront exposes three root-level discovery files:

- `/sitemap.xml` is generated from public static pages and indexable CMS products and published journal entries. Pages marked noindex or using an external canonical are omitted where applicable.
- `/robots.txt` points crawlers to the sitemap, allows the public storefront and SEO media, and disallows the private API and bag route.
- `/llms.txt` is a Markdown plain-text guide to the brand and key public pages. Product availability and prices remain live in the shop rather than being duplicated in this file.

Set `NEXT_PUBLIC_SITE_URL` to the canonical public origin when deploying to a different domain. It is used to generate absolute metadata and discovery-file URLs; the default is `https://giftheritagenepal.com`.

The canonical origin is always the `www`-free domain: a leading `www.` is dropped from the configured value, and `www.giftheritagenepal.com` permanently redirects to `https://giftheritagenepal.com`. Every page therefore emits the same canonical link, Open Graph URL and schema URL — including pages that editors add later, and CMS canonical URLs saved while the alias domain was still in use.

## Performance

The storefront is measured on an iPhone-class profile (390 × 844 @3×, CPU ÷4,
4G) rather than only on a desktop browser:

```bash
npm run build && npm run start -- --port 3100 &
BASE_URL=http://localhost:3100/ npm run perf:ios
```

Image optimization is enabled (`next.config.ts`): CMS originals stay stored
untouched, while phones receive phone-sized AVIF/WebP renditions. `sharp` is a
runtime dependency for that reason. See
[docs/mobile-performance.md](docs/mobile-performance.md) for what was slow on
iOS, the changes, the before/after numbers and the guardrails for new sections.

## Notes

- **Contact delivery:** `/contact` sends via FormSubmit. The inbox owner must confirm FormSubmit's first-use activation email before messages will arrive; follow the launch checklist in [docs/contact-form.md](docs/contact-form.md).
- **Fonts:** Storefront body copy and interface text use self-hosted Geist Mono (`geist` package), with Mona Sans headings. The Payload admin and backend tour use the self-hosted Archivo Variable font (`@fontsource-variable/archivo`). No external font request is needed.
- **MUI v9:** system props (`fontWeight`, `justifyContent`, …) must be passed via `sx`, not as direct props.
- **Lenis + GSAP:** `SmoothScroll` is mounted in the root layout; register extra ScrollTrigger animations inside components with `gsap.registerPlugin(ScrollTrigger)`.
