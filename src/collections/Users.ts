import type { CollectionConfig } from "payload";

const isAdmin = (user: unknown): boolean =>
  typeof user === "object" && user !== null && "role" in user && user.role === "admin";
const isStaff = (user: unknown): boolean =>
  typeof user === "object" && user !== null && "role" in user && user.role === "staff";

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
  access: {
    admin: ({ req }) => isAdmin(req.user) || isStaff(req.user),
    // A staff member can read/update their own profile and password, never
    // another account. Only admins can invite/delete users or assign roles.
    read: ({ req }) => isAdmin(req.user) || (isStaff(req.user) && req.user?.id
      ? { id: { equals: req.user.id } } : false),
    create: ({ req }) => isAdmin(req.user),
    update: ({ req }) => isAdmin(req.user) || (isStaff(req.user) && req.user?.id
      ? { id: { equals: req.user.id } } : false),
    delete: ({ req }) => isAdmin(req.user),
  },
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
      access: {
        // A staff profile edit must not turn into an admin via a crafted REST
        // request. The first-user bootstrap is a separate overrideAccess flow.
        create: ({ req }) => isAdmin(req.user),
        update: ({ req }) => isAdmin(req.user),
      },
    },
  ],
};
