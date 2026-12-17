import type { CollectionConfig } from "payload";

import { revalidateStorefront } from "@/lib/revalidate";

/** Messages that slide across the announcement bar above the header. */
export const Announcements: CollectionConfig = {
  slug: "announcements",
  admin: {
    useAsTitle: "message",
    group: "Storefront",
    defaultColumns: ["message", "active", "order"],
    description: "Only active messages appear in the bar at the top of the site.",
  },
  access: { read: () => true },
  fields: [
    { name: "message", type: "text", required: true },
    { name: "link", type: "text", label: "Link (optional)" },
    { name: "active", type: "checkbox", defaultValue: true },
    { name: "order", type: "number", defaultValue: 0, admin: { description: "Lower numbers slide first." } },
  ],
  hooks: {
    afterChange: [() => revalidateStorefront()],
    afterDelete: [() => revalidateStorefront()],
  },
};
