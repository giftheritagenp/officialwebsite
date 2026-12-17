import type { CollectionConfig } from "payload";

import { revalidateStorefront } from "@/lib/revalidate";

/** Occasions — Dashain, Tihar, weddings, housewarming. */
export const Occasions: CollectionConfig = {
  slug: "occasions",
  labels: { singular: "Occasion", plural: "Occasions" },
  admin: {
    useAsTitle: "title",
    group: "Catalogue",
    defaultColumns: ["title", "slug", "updatedAt"],
    description: "Gifting occasions a product can be filed under.",
  },
  access: { read: () => true },
  fields: [
    { name: "title", type: "text", required: true },
    { name: "slug", type: "text", required: true, unique: true, index: true },
    { name: "description", type: "textarea" },
  ],
  hooks: {
    afterChange: [() => revalidateStorefront()],
    afterDelete: [() => revalidateStorefront()],
  },
};
