import type { CollectionConfig } from "payload";

import { revalidateStorefront } from "@/lib/revalidate";

/** Store the original image/video bytes; neither the CMS nor the storefront
 * should manufacture a smaller or re-encoded version for display. */
export const Media: CollectionConfig = {
  slug: "media",
  admin: { group: "Settings", description: "Original images and videos used across the storefront." },
  access: { read: () => true },
  upload: {
    staticDir: "public/media",
    // No imageSizes, crop or focal point: future uploads remain the source file.
    // Existing media records and files still have their old derivatives, but
    // storefront getters select `url` rather than any `sizes.*.url`.
    crop: false,
    focalPoint: false,
    adminThumbnail: ({ doc }) =>
      typeof doc?.mimeType === "string" && doc.mimeType.startsWith("image/") &&
      typeof doc.filename === "string"
        ? `/api/media/file/${encodeURIComponent(doc.filename)}`
        : null,
    mimeTypes: ["image/*", "video/*"],
    modifyResponseHeaders: ({ headers }) => {
      // Ask intermediaries not to recompress the original file or video ranges.
      headers.set("Cache-Control", "no-transform");
      return headers;
    },
  },
  fields: [{ name: "alt", type: "text", label: "Alt text", required: true }],
  hooks: {
    afterChange: [() => revalidateStorefront()],
    afterDelete: [() => revalidateStorefront()],
  },
};
