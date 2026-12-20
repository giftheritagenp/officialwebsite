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
      admin: { hidden: true, description: "Legacy setting; the storefront uses a continuous ticker." },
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
      admin: { description: "Bank transfer remains disabled until you upload a verified bank QR and enter the matching account details. The demo number 0123456789012 is deliberately blocked: replace it with the real verified account before accepting payments." },
      fields: [
        {
          name: "paymentQr",
          type: "upload",
          relationTo: "media",
          label: "Bank QR code",
          filterOptions: { mimeType: { contains: "image/" } },
          admin: {
            description:
              "Upload your bank-issued PNG, JPEG or WEBP QR and enter its matching account. Checkout offers bank transfer only once a QR and the full account details are filled in; otherwise only COD is offered.",
          },
        },
        {
          type: "row",
          fields: [
            { name: "bankName", type: "text", label: "Bank" },
            { name: "bankBranch", type: "text", label: "Branch" },
          ],
        },
        {
          type: "row",
          fields: [
            { name: "accountName", type: "text", label: "Account name", defaultValue: brand.legal },
            { name: "accountNumber", type: "text", label: "Account number",
              admin: { description: "Enter the real account matching this QR. While the demo placeholder 0123456789012 is present, checkout keeps bank transfer disabled." } },
          ],
        },
        {
          name: "paymentNote",
          type: "textarea",
          label: "Note under the QR",
          defaultValue:
            "Transfer the displayed total, then upload your payment receipt. We verify the transfer before dispatch.",
        },
      ],
    },
  ],
  hooks: {
    afterChange: [() => revalidateStorefront()],
  },
};
