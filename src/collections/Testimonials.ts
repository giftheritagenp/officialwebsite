import type { CollectionConfig } from "payload";

import { revalidateStorefront } from "@/lib/revalidate";

/** Editor-managed customer testimonials for the existing homepage reviews rail.
 * Placed in Sales immediately after Discounts in the flat admin sidebar. */
export const Testimonials: CollectionConfig = {
  slug: "testimonials",
  labels: { singular: "Testimonial", plural: "Testimonials" },
  admin: {
    group: "Sales",
    useAsTitle: "customerName",
    defaultColumns: ["customerName", "rating", "boughtProduct", "updatedAt"],
    description: "Customer quotes shown in the existing homepage reviews section. Add only genuine customer feedback.",
  },
  access: { read: () => true },
  fields: [
    { name: "customerName", type: "text", label: "Customer's name", required: true, maxLength: 80 },
    {
      name: "rating",
      type: "select",
      label: "Rating",
      required: true,
      options: [
        { label: "1 star", value: "1" },
        { label: "2 stars", value: "2" },
        { label: "3 stars", value: "3" },
        { label: "4 stars", value: "4" },
        { label: "5 stars", value: "5" },
      ],
    },
    {
      name: "content", type: "textarea", label: "Content", required: true, maxLength: 180,
      admin: { description: "Cards grow to fit the quote on phones, tablets and desktop; a concise quote just keeps the row of cards more even." },
    },
    { name: "boughtProduct", type: "text", label: "Bought Product", required: true, maxLength: 90 },
  ],
  hooks: {
    afterChange: [() => revalidateStorefront()],
    afterDelete: [() => revalidateStorefront()],
  },
};
