import type { CollectionConfig, Validate } from "payload";

import { revalidateRedirectRules } from "@/lib/redirects/revalidate";

const isAdmin = (user: unknown): boolean =>
  typeof user === "object" && user !== null && "role" in user && user.role === "admin";
const terminalStatus = (status: unknown) => status === "410" || status === "451";

/** Managed URL rules for Rank Math-style redirects and removed-page responses. */
export const Redirects: CollectionConfig = {
  slug: "redirects",
  labels: { singular: "Redirection", plural: "Redirections" },
  admin: {
    useAsTitle: "source",
    group: "Storefront",
    defaultColumns: ["source", "destination", "statusCode", "active", "hits", "lastHitAt"],
    description: "Manage permanent, temporary, regex and removed-page redirects. Slug changes to products and journal posts create 301 rules automatically.",
  },
  access: {
    admin: ({ req }) => isAdmin(req.user),
    read: ({ req }) => isAdmin(req.user),
    create: ({ req }) => isAdmin(req.user),
    update: ({ req }) => isAdmin(req.user),
    delete: ({ req }) => isAdmin(req.user),
  },
  fields: [
    {
      name: "source",
      type: "text",
      required: true,
      unique: true,
      index: true,
      maxLength: 300,
      admin: { description: "Path to match, beginning with /. Example: /old-product. Add a query string only when Ignore query parameters is off." },
      validate: ((value: unknown, { siblingData }: { siblingData: Record<string, unknown> }) => {
        if (typeof value !== "string" || /[\r\n]/.test(value)) return "Enter a valid source path.";
        if (siblingData.regex) {
          if (/^(?:https?:)?\/\//i.test(value) || !value.includes("/")) return "Regex source must match a local path, not a full URL.";
          try { new RegExp(value, siblingData.ignoreCase ? "i" : ""); }
          catch { return "Enter a valid regular expression."; }
          return true;
        }
        if (!value.startsWith("/") || value.startsWith("//")) {
          return "Enter a local path beginning with / (not a protocol-relative URL).";
        }
        return true;
      }) as Validate,
    },
    {
      name: "destination",
      type: "text",
      maxLength: 1000,
      admin: {
        condition: (_, siblingData) => !terminalStatus(siblingData.statusCode),
        description: "Use a site path (/new-page) or a full http(s) URL. Regex rules can use capture groups such as $1.",
      },
      validate: ((value: unknown, { siblingData }: { siblingData: Record<string, unknown> }) => {
        if (terminalStatus(siblingData.statusCode)) return true;
        if (typeof value !== "string" || !value.trim()) return "A destination is required for 301, 302 and 307 redirects.";
        const destination = value.trim();
        if (destination.startsWith("/") && !destination.startsWith("//")) return true;
        try {
          const url = new URL(destination);
          return ["http:", "https:"].includes(url.protocol) || "Use a site path or an http(s) URL.";
        } catch {
          return "Use a site path or a full http(s) URL.";
        }
      }) as Validate,
    },
    {
      name: "statusCode",
      type: "select",
      label: "Redirection type",
      required: true,
      defaultValue: "301",
      options: [
        { label: "301 · Permanent move", value: "301" },
        { label: "302 · Temporary move", value: "302" },
        { label: "307 · Temporary redirect (preserve method)", value: "307" },
        { label: "410 · Content deleted", value: "410" },
        { label: "451 · Unavailable for legal reasons", value: "451" },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "active", type: "checkbox", defaultValue: true, admin: { description: "Turn a rule off without deleting it." } },
        { name: "regex", type: "checkbox", defaultValue: false, label: "Use regular expression" },
        { name: "ignoreCase", type: "checkbox", defaultValue: false, label: "Ignore letter case" },
        { name: "ignoreTrailingSlash", type: "checkbox", defaultValue: true, label: "Ignore trailing slash" },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "ignoreQueryParams", type: "checkbox", defaultValue: true, label: "Ignore query parameters" },
        { name: "preserveQuery", type: "checkbox", defaultValue: true, label: "Preserve query parameters on destination" },
        {
          name: "category",
          type: "select",
          defaultValue: "general",
          label: "Category",
          options: [
            { label: "General", value: "general" },
            { label: "Product", value: "product" },
            { label: "Journal", value: "journal" },
            { label: "Campaign", value: "campaign" },
            { label: "Other", value: "other" },
          ],
        },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "priority", type: "number", min: 0, max: 999, defaultValue: 10, admin: { description: "Lower numbers are checked first when several regex rules could match." } },
        { name: "hits", type: "number", defaultValue: 0, admin: { readOnly: true, description: "Number of requests served by this rule." } },
        { name: "lastHitAt", type: "date", admin: { readOnly: true, date: { pickerAppearance: "dayAndTime" } } },
      ],
    },
    { name: "autoCreated", type: "checkbox", defaultValue: false, admin: { readOnly: true, description: "Created automatically when a product or journal URL slug changes." } },
    { name: "notes", type: "textarea", label: "Notes" },
  ],
  hooks: {
    afterChange: [({ doc, context }) => {
      if (context?.skipRedirectCacheInvalidation !== true) revalidateRedirectRules();
      return doc;
    }],
    afterDelete: [() => revalidateRedirectRules()],
  },
};
