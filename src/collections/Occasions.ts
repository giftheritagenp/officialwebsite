import type { CollectionConfig } from "payload";

import { revalidateStorefront } from "@/lib/revalidate";

/** Occasion categories shown as sections in the public gifting directory. */
export const Occasions: CollectionConfig = {
  slug: "occasions",
  labels: { singular: "Occasion", plural: "Occasions" },
  admin: {
    useAsTitle: "title",
    group: "Catalogue",
    defaultColumns: ["title", "slug", "updatedAt"],
    description: "Each occasion appears as a section on the public Occasions page. Assign a product's occasion in its Gifting tab.",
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
