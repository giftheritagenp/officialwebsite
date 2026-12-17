import type { GlobalConfig } from "payload";

import { revalidateStorefront } from "@/lib/revalidate";

/**
 * Raw code injection. Each block is written into the storefront document at the
 * position named — head between <head> and </head>, body immediately inside
 * <body>, footer inside <footer>. Rendered unescaped, so staff only.
 */
export const CodeSnippets: GlobalConfig = {
  slug: "code-snippets",
  label: "Code snippets",
  admin: {
    group: "Storefront",
    description:
      "Inject analytics, pixels or verification tags. Blocks are inserted exactly where they are labelled.",
  },
  access: { read: () => true },
  fields: [
    {
      name: "head",
      type: "textarea",
      label: "Head — between <head> and </head>",
      admin: {
        rows: 8,
        description:
          "Runs before the page paints. Correct place for analytics base tags, meta verification and preload hints.",
        placeholder: '<meta name="google-site-verification" content="…" />',
      },
    },
    {
      name: "body",
      type: "textarea",
      label: "Body — first thing inside <body>",
      admin: {
        rows: 8,
        description: "Correct place for tag managers and noscript fallbacks.",
        placeholder: "<!-- Google Tag Manager (noscript) -->",
      },
    },
    {
      name: "footer",
      type: "textarea",
      label: "Footer — inside <footer>",
      admin: {
        rows: 8,
        description: "Correct place for chat widgets and deferred scripts.",
        placeholder: "<script src=\"…\" defer></script>",
      },
    },
    {
      name: "headEnabled",
      type: "checkbox",
      label: "Head snippet active",
      defaultValue: true,
      admin: { position: "sidebar" },
    },
    {
      name: "bodyEnabled",
      type: "checkbox",
      label: "Body snippet active",
      defaultValue: true,
      admin: { position: "sidebar" },
    },
    {
      name: "footerEnabled",
      type: "checkbox",
      label: "Footer snippet active",
      defaultValue: true,
      admin: { position: "sidebar" },
    },
  ],
  hooks: {
    afterChange: [() => revalidateStorefront()],
  },
};
