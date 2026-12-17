import type { CollectionConfig } from "payload";

/** Product photography, video posters and editorial imagery. */
export const Media: CollectionConfig = {
  slug: "media",
  admin: { group: "Settings", description: "Images and video used across the storefront." },
  access: { read: () => true },
  upload: {
    staticDir: "public/media",
    imageSizes: [
      { name: "thumbnail", width: 400, height: 500, position: "centre" },
      { name: "card", width: 800, height: 1000, position: "centre" },
      { name: "wide", width: 1600, position: "centre" },
    ],
    adminThumbnail: "thumbnail",
    mimeTypes: ["image/*", "video/*"],
  },
  fields: [{ name: "alt", type: "text", label: "Alt text", required: true }],
};
