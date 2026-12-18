import type { CollectionConfig } from "payload";

import { revalidateStorefront } from "@/lib/revalidate";

/** Collection categories — "Candles", "Bowls & Jars" and so on. */
export const ProductCollections: CollectionConfig = {
  slug: "product-collections",
  labels: { singular: "Collection", plural: "Collections" },
  admin: {
    useAsTitle: "title",
    group: "Catalogue",
    defaultColumns: ["title", "slug", "products", "updatedAt"],
    description: "Admin product categories. Public browse filters currently follow the checked-in catalogue.",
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
