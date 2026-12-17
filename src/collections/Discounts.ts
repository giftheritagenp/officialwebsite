import type { CollectionConfig } from "payload";

/** Discount codes applied at checkout. */
export const Discounts: CollectionConfig = {
  slug: "discounts",
  admin: {
    useAsTitle: "code",
    group: "Sales",
    defaultColumns: ["code", "type", "value", "active", "usageCount"],
    description: "Codes customers can enter in the bag. Validated server-side at checkout.",
  },
  access: { read: () => true },
  fields: [
    { name: "code", type: "text", required: true, unique: true, index: true },
    {
      name: "type",
      type: "select",
      required: true,
      defaultValue: "percentage",
      options: [
        { label: "Percentage off", value: "percentage" },
        { label: "Fixed amount off", value: "fixed" },
      ],
    },
    { name: "value", type: "number", required: true, min: 0 },
    {
      type: "row",
      fields: [
        { name: "minOrder", type: "number", defaultValue: 0, label: "Minimum order value" },
        { name: "usageLimit", type: "number", label: "Usage limit (blank = unlimited)" },
      ],
    },
    { name: "usageCount", type: "number", defaultValue: 0, admin: { readOnly: true } },
    { name: "active", type: "checkbox", defaultValue: true },
    { name: "expiresAt", type: "date", label: "Expires on" },
    { name: "description", type: "text" },
  ],
};
