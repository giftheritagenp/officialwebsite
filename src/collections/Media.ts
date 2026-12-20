import type { CollectionConfig } from "payload";

import { syncPublicMediaThumbnail } from "@/lib/media-storage";
import { revalidateStorefront } from "@/lib/revalidate";

/** Store the original image/video bytes; neither the CMS nor the storefront
 * should manufacture a smaller or re-encoded version for display.
 *
 * With `BLOB_READ_WRITE_TOKEN` set (docs/vercel-blob-storage.md), files are
 * stored in Vercel Blob object storage; otherwise they are written to
 * `public/media` for local development. */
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
    adminThumbnail: ({ doc }) => {
      if (typeof doc?.mimeType !== "string" || !doc.mimeType.startsWith("image/")) return null;
      // Object storage (Vercel Blob) serves its own absolute URLs.
      if (typeof doc?.url === "string" && /^https?:\/\//i.test(doc.url)) return doc.url;
      return typeof doc?.filename === "string"
        ? `/api/media/file/${encodeURIComponent(doc.filename)}`
        : null;
    },
    mimeTypes: ["image/*", "video/*"],
    modifyResponseHeaders: ({ headers }) => {
      // Ask intermediaries not to recompress the original file or video ranges.
      headers.set("Cache-Control", "no-transform");
      return headers;
    },
  },
  fields: [{ name: "alt", type: "text", label: "Alt text", required: true }],
  hooks: {
    afterRead: [({ doc }) => syncPublicMediaThumbnail(doc)],
    afterChange: [() => revalidateStorefront()],
    afterDelete: [() => revalidateStorefront()],
  },
};
