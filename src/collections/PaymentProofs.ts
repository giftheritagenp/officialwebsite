import type { CollectionConfig } from "payload";

/**
 * Screenshots and PDFs customers upload as proof of a bank transfer.
 *
 * Deliberately not in `media`: that collection is publicly readable, and these
 * are somebody's bank receipt. Files are written outside `public/`, so the only
 * way to fetch one is through this collection's access rules.
 */
export const PaymentProofs: CollectionConfig = {
  slug: "payment-proofs",
  labels: { singular: "Payment proof", plural: "Payment proofs" },
  admin: {
    group: "Sales",
    useAsTitle: "filename",
    defaultColumns: ["filename", "mimeType", "filesize", "createdAt"],
    description: "Uploaded at checkout when a customer pays by bank transfer.",
  },
  access: {
    // staff only; the checkout route writes these with the local API
    read: ({ req }) => Boolean(req.user),
    create: ({ req }) => Boolean(req.user),
    update: ({ req }) => Boolean(req.user),
    delete: ({ req }) => Boolean(req.user),
  },
  upload: {
    staticDir: "private/payment-proofs",
    mimeTypes: ["image/*", "application/pdf"],
    adminThumbnail: ({ doc }) =>
      typeof doc?.mimeType === "string" && doc.mimeType.startsWith("image/")
        ? `/api/payment-proofs/file/${doc.filename}`
        : null,
  },
  fields: [
    {
      name: "note",
      type: "text",
      label: "Note",
      admin: { description: "Optional context, e.g. the bank reference." },
    },
  ],
};
