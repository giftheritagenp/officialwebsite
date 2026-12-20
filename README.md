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

## Notes

- **Contact delivery:** `/contact` sends via FormSubmit. The inbox owner must confirm FormSubmit's first-use activation email before messages will arrive; follow the launch checklist in [docs/contact-form.md](docs/contact-form.md).
- **Fonts:** Body copy and interface text use self-hosted Geist Mono (`geist` package); headings use the original self-hosted Mona Sans on the storefront and Helvetica in the admin. No external font request is needed.
- **MUI v9:** system props (`fontWeight`, `justifyContent`, …) must be passed via `sx`, not as direct props.
- **Lenis + GSAP:** `SmoothScroll` is mounted in the root layout; register extra ScrollTrigger animations inside components with `gsap.registerPlugin(ScrollTrigger)`.
