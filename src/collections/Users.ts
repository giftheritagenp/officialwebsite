import type { CollectionConfig } from "payload";

/**
 * Preview panes embed the admin in a cross-site iframe, where a `SameSite=Lax`
 * cookie is refused. Setting `SameSite=None; Secure` lets the session survive
 * in frames that still permit third-party cookies; it needs HTTPS, so it stays
 * behind a flag and is off for local runs.
 */
const crossSiteCookies = process.env.PAYLOAD_COOKIE_CROSS_SITE === "true";

/** Admin accounts. No public signup: accounts are created by seeding or CLI. */
export const Users: CollectionConfig = {
  slug: "users",
  auth: crossSiteCookies
    ? { cookies: { sameSite: "None", secure: true } }
    : true,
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
