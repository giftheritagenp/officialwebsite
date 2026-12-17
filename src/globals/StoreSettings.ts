import type { GlobalConfig } from "payload";

import { revalidateStorefront } from "@/lib/revalidate";

/** Storefront-wide switches that are not per-record. */
export const StoreSettings: GlobalConfig = {
  slug: "store-settings",
  label: "Store settings",
  admin: { group: "Storefront", description: "Announcement bar behaviour and storefront copy." },
  access: { read: () => true },
  fields: [
    {
      name: "announcementEnabled",
      type: "checkbox",
      label: "Show the announcement bar",
      defaultValue: true,
    },
    {
      name: "announcementBehaviour",
      type: "select",
      label: "Animation",
      defaultValue: "slide",
      options: [
        { label: "Slide one message at a time", value: "slide" },
        { label: "Continuous marquee", value: "marquee" },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "announcementSpeed", type: "number", label: "Seconds per message", defaultValue: 5, min: 2, max: 20 },
        { name: "freeShippingThreshold", type: "number", label: "Free shipping over (Rs)", defaultValue: 5000 },
      ],
    },
    { name: "shippingFee", type: "number", label: "Delivery fee (Rs)", defaultValue: 150 },
    { name: "supportEmail", type: "email", defaultValue: "hello@giftheritagenepal.com" },
  ],
  hooks: {
    afterChange: [() => revalidateStorefront()],
  },
};
