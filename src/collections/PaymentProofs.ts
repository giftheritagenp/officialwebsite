import type { CollectionConfig } from "payload";

/**
 * Screenshots and PDFs customers upload as proof of a bank transfer.
 *
 * Deliberately not in `media`: that collection is publicly readable, and these
 * are somebody's bank receipt. Locally, files are written outside `public/` so
 * the only way to fetch one is through this collection's access rules. On
 * Vercel, they go to Blob object storage with unguessable, randomly suffixed
 * keys under a `payment-proofs/` prefix (see docs/vercel-blob-storage.md for
 * the storage model and its privacy trade-off).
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
    adminThumbnail: ({ doc }) => {
      if (typeof doc?.mimeType !== "string" || !doc.mimeType.startsWith("image/")) return null;
      // Object storage (Vercel Blob) serves its own absolute URLs.
      if (typeof doc?.url === "string" && /^https?:\/\//i.test(doc.url)) return doc.url;
      return typeof doc?.filename === "string"
        ? `/api/payment-proofs/file/${encodeURIComponent(doc.filename)}`
        : null;
    },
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
