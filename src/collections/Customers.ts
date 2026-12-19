import type { CollectionConfig } from "payload";

import { normalizedEmail } from "@/lib/crm/consent";
import { enqueueCustomer } from "@/lib/crm/outbox";

const isAdmin = (user: unknown): boolean =>
  typeof user === "object" && user !== null && "role" in user && user.role === "admin";

/** Guest buyer profiles. Staff Users are separate authenticated admin accounts. */
export const Customers: CollectionConfig = {
  slug: "customers",
  admin: {
    group: "CRM",
    useAsTitle: "email",
    defaultColumns: ["email", "fullName", "marketingStatus", "eligibleOrderCount", "lifetimeValueNpr"],
    description: "Payload-owned buyer identity and marketing consent. Never copy this into staff Users.",
  },
  access: {
    read: ({ req }) => Boolean(req.user),
    create: ({ req }) => isAdmin(req.user),
    update: ({ req }) => isAdmin(req.user),
    delete: ({ req }) => isAdmin(req.user),
  },
  fields: [
    { name: "email", type: "email", required: true, unique: true, index: true },
    { name: "fullName", type: "text" },
    {
      name: "marketingStatus", type: "select", required: true, defaultValue: "unknown",
      options: [
        { label: "No opt-in", value: "unknown" },
        { label: "Opted in", value: "granted" },
        { label: "Unsubscribed", value: "unsubscribed" },
        { label: "Bounced", value: "bounced" },
        { label: "Suppressed / spam report", value: "suppressed" },
      ],
      admin: { description: "Unsubscribed/bounced is sticky; do not re-enable via checkout." },
    },
    { name: "marketingConsentAt", type: "date" },
    { name: "marketingConsentSource", type: "text" },
    { name: "firstOrderAt", type: "date" },
    { name: "lastOrderAt", type: "date" },
    { name: "eligibleOrderCount", type: "number", defaultValue: 0 },
    { name: "lifetimeValueNpr", type: "number", defaultValue: 0 },
  ],
  hooks: {
    beforeValidate: [({ data }) => {
      if (data?.email && typeof data.email === "string") data.email = normalizedEmail(data.email);
      return data;
    }],
    beforeChange: [({ data, originalDoc, req }) => {
      // An admin edit cannot clear or downgrade a provider opt-out, including
      // a bounce/spam suppression changed to an ordinary unsubscribe. Verified
      // re-consent needs a separate deliberately recorded staff process.
      const severity: Record<string, number> = { unsubscribed: 1, bounced: 2, suppressed: 3 };
      if (data?.marketingStatus && originalDoc?.marketingStatus
        && (severity[originalDoc.marketingStatus] ?? 0) > (severity[data.marketingStatus] ?? 0)
        && req.context?.verifiedReconsent !== true) data.marketingStatus = originalDoc.marketingStatus;
      return data;
    }],
    afterChange: [async ({ doc, req }) => {
      if (req.context?.skipCrmHooks) return doc;
      await enqueueCustomer(req.payload, doc, req);
      return doc;
    }],
  },
};
