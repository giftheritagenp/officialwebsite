import type { CollectionConfig } from "payload";

const isAdmin = (user: unknown): boolean =>
  typeof user === "object" && user !== null && "role" in user && user.role === "admin";

/** A local, Payload-owned list of people who have placed an order. */
export const Customers: CollectionConfig = {
  slug: "customers",
  admin: {
    group: false,
    useAsTitle: "fullName",
    defaultColumns: ["fullName", "email", "phone", "updatedAt"],
    description: "Contact details are added automatically when a customer places an order.",
  },
  access: {
    read: ({ req }) => Boolean(req.user),
    create: ({ req }) => isAdmin(req.user),
    update: ({ req }) => isAdmin(req.user),
    delete: ({ req }) => isAdmin(req.user),
  },
  fields: [
    { name: "fullName", type: "text", required: true, label: "Name" },
    { name: "email", type: "email", required: true, unique: true, index: true, label: "Email address" },
    { name: "phone", type: "text", label: "Phone number" },
  ],
};
