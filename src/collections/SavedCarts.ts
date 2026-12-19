import type { CollectionConfig } from "payload";

/** Only explicitly consented checkout carts are stored, never anonymous browsing.
 * The public restore capability is a keyed, unguessable token; only its HMAC is persisted. */
export const SavedCarts: CollectionConfig = {
  slug: "saved-carts",
  admin: {
    group: false, // NavCRM provides the grouped backend menu
    useAsTitle: "customerEmail",
    defaultColumns: ["customerEmail", "status", "lastTouchedAt", "reminderSentAt"],
    description: "Consented, expiring cart snapshots. No prices, address or raw restore tokens.",
  },
  access: {
    read: ({ req }) => Boolean(req.user),
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  fields: [
    { name: "tokenHash", type: "text", unique: true, required: true, admin: { hidden: true } },
    { name: "customerEmail", type: "email", required: true },
    {
      name: "items", type: "array", required: true,
      fields: [
        { name: "slug", type: "text", required: true },
        { name: "size", type: "text" },
        { name: "qty", type: "number", required: true, min: 1, max: 20 },
      ],
    },
    {
      name: "status", type: "select", required: true, defaultValue: "active",
      options: [
        { label: "Active", value: "active" },
        { label: "Completed", value: "completed" },
        { label: "Revoked", value: "revoked" },
      ],
    },
    { name: "lastTouchedAt", type: "date", required: true },
    { name: "expiresAt", type: "date", required: true },
    { name: "reminderEligibleAt", type: "date" },
    { name: "reminderSentAt", type: "date" },
    { name: "consentAt", type: "date", required: true },
    { name: "consentVersion", type: "text", required: true },
    { name: "revision", type: "number", required: true, defaultValue: 0 },
  ],
};
