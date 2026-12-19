import type { CollectionConfig } from "payload";

/** Durable local outbox: a Payload job drains these records; external HTTP never
 * runs in checkout/collection hooks. Unique keys fence replays and backfills. */
export const CrmEvents: CollectionConfig = {
  slug: "crm-events",
  admin: {
    group: false, // NavCRM provides the grouped backend menu
    useAsTitle: "eventKey",
    defaultColumns: ["eventKey", "kind", "state", "attempts", "nextAttemptAt"],
    description: "Twenty/Loops delivery state; investigate here, then use CRM → Queue recovery to requeue one reviewed blocked event.",
  },
  access: {
    read: ({ req }) => Boolean(req.user),
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  fields: [
    { name: "eventKey", type: "text", unique: true, required: true },
    {
      name: "kind", type: "select", required: true,
      options: [
        { label: "Twenty person", value: "twenty-customer" },
        { label: "Twenty order", value: "twenty-order" },
        { label: "Loops contact", value: "loops-contact" },
        { label: "Loops receipt", value: "loops-receipt" },
        { label: "Loops order event", value: "loops-order" },
        { label: "Loops cart reminder", value: "loops-cart" },
      ],
    },
    { name: "referenceId", type: "number", required: true },
    {
      name: "state", type: "select", required: true, defaultValue: "pending",
      options: [
        { label: "Pending", value: "pending" },
        { label: "Processing", value: "processing" },
        { label: "Delivered", value: "delivered" },
        { label: "Blocked", value: "blocked" },
      ],
    },
    { name: "nextAttemptAt", type: "date", required: true },
    { name: "processingAt", type: "date" },
    { name: "processedAt", type: "date" },
    { name: "attempts", type: "number", required: true, defaultValue: 0 },
    { name: "errorCode", type: "text", admin: { description: "Redacted status code only; never response bodies or credentials." } },
  ],
};
