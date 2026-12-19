import type { CollectionConfig } from "payload";

import { revalidateStorefront } from "@/lib/revalidate";

/** Collections displayed as sections on the public Collection page. */
export const ProductCollections: CollectionConfig = {
  slug: "product-collections",
  labels: { singular: "Collection", plural: "Collections" },
  admin: {
    useAsTitle: "title",
    group: "Catalogue",
    defaultColumns: ["title", "slug", "updatedAt"],
    description: "Each collection appears as a section on the public Collection page. Assign products to it in their Gifting tab.",
  },
  access: { read: () => true },
  fields: [
    { name: "title", type: "text", required: true },
    { name: "slug", type: "text", required: true, unique: true, index: true },
    { name: "description", type: "textarea" },
    { name: "image", type: "upload", relationTo: "media" },
  ],
  hooks: {
    afterChange: [() => revalidateStorefront()],
    afterDelete: [() => revalidateStorefront()],
  },
};
