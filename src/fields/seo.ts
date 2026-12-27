import type { Field } from "payload";

/** Keep these fields on *pages*, never on collection/occasion category records.
 * The product's existing `meta` group and the two page globals use the same
 * field names, so the metadata renderer can treat them consistently. */
export function seoFields(excerptDescription: string): Field[] {
  return [
    {
      name: "metaTitle", type: "text", label: "Meta Title",
      admin: { description: "Browser and search-result title. Leave blank to use the page title." },
    },
    {
      name: "metaDescription", type: "textarea", label: "Meta Description", maxLength: 160,
      admin: { description: "Search-result description (up to 160 characters). Leave blank to use the excerpt or page summary." },
    },
    {
      name: "excerpt", type: "textarea", label: "Excerpt", maxLength: 300,
      admin: { description: excerptDescription },
    },
    {
      name: "metaKeywords", type: "textarea", label: "Meta Keywords",
      admin: { description: "Optional comma-separated terms. Modern search engines generally do not use this tag for ranking." },
    },
    {
      name: "canonicalUrl", type: "text", label: "Canonical URL",
      admin: { description: "Optional absolute http(s) URL. Leave blank to use this page's own public URL (without filters). This site's own URLs are always canonicalized to https://giftheritagenepal.com, without `www.`." },
      validate: (value: unknown) => {
        if (value == null || value === "") return true;
        if (typeof value !== "string") return "Enter an absolute http(s) URL.";
        try {
          const url = new URL(value.trim());
          return (["http:", "https:"].includes(url.protocol) && !url.username && !url.password && !url.hash && !url.search)
            || "Enter an absolute http(s) URL without credentials, a query string or a fragment.";
        } catch {
          return "Enter an absolute http(s) URL.";
        }
      },
    },
    {
      name: "featuredImage", type: "upload", relationTo: "media", label: "Featured Image",
      filterOptions: { mimeType: { contains: "image/" } },
      admin: { description: "Choose an image (videos are excluded). Used for Open Graph/Twitter previews; also the hero and card image for journal posts." },
    },
    {
      type: "row",
      fields: [
        { name: "noIndex", type: "checkbox", label: "Hide from search engines (noindex)", defaultValue: false },
        { name: "noFollow", type: "checkbox", label: "Do not follow links (nofollow)", defaultValue: false },
      ],
    },
    {
      name: "socialTitle", type: "text", label: "Social Title",
      admin: { description: "Optional Open Graph/Twitter title; falls back to Meta Title." },
    },
    {
      name: "socialDescription", type: "textarea", label: "Social Description", maxLength: 200,
      admin: { description: "Optional Open Graph/Twitter description; falls back to Meta Description." },
    },
  ];
}
