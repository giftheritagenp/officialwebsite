import type { GlobalConfig } from "payload";

import { brand } from "@/data/home";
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
    { name: "supportEmail", type: "email", defaultValue: brand.email },
    {
      type: "collapsible",
      label: "Payment — bank transfer",
      admin: { description: "Shown at checkout when a customer chooses online payment." },
      fields: [
        {
          name: "paymentQr",
          type: "upload",
          relationTo: "media",
          label: "Bank QR code",
          filterOptions: { mimeType: { contains: "image/" } },
          admin: {
            description:
              "Upload the QR from your bank. Leave empty to use the default at /images/payment-qr.png.",
          },
        },
        {
          type: "row",
          fields: [
            { name: "bankName", type: "text", label: "Bank", defaultValue: "Nabil Bank" },
            { name: "bankBranch", type: "text", label: "Branch", defaultValue: "Jhamsikhel, Lalitpur" },
          ],
        },
        {
          type: "row",
          fields: [
            { name: "accountName", type: "text", label: "Account name", defaultValue: "Gift Heritage Nepal Pvt. Ltd." },
            { name: "accountNumber", type: "text", label: "Account number", defaultValue: "0123456789012" },
          ],
        },
        {
          name: "paymentNote",
          type: "textarea",
          label: "Note under the QR",
          defaultValue:
            "Add your order number as the reference, then upload the receipt below. We confirm the transfer before dispatch.",
        },
      ],
    },
  ],
  hooks: {
    afterChange: [() => revalidateStorefront()],
  },
};
