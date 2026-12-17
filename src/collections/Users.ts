import type { CollectionConfig } from "payload";

/** Admin accounts. No public signup: accounts are created by seeding or CLI. */
export const Users: CollectionConfig = {
  slug: "users",
  auth: true,
  admin: {
    useAsTitle: "email",
    group: "Settings",
    defaultColumns: ["email", "name", "updatedAt"],
  },
  fields: [
    { name: "name", type: "text", label: "Full name" },
    {
      name: "role",
      type: "select",
      defaultValue: "admin",
      options: [
        { label: "Admin", value: "admin" },
        { label: "Staff", value: "staff" },
      ],
    },
  ],
};
