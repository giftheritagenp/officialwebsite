import path from "path";
import { fileURLToPath } from "url";

import { sqliteAdapter } from "@payloadcms/db-sqlite";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { buildConfig } from "payload";
import sharp from "sharp";

import { Announcements } from "./collections/Announcements";
import { Discounts } from "./collections/Discounts";
import { Media } from "./collections/Media";
import { Occasions } from "./collections/Occasions";
import { Orders } from "./collections/Orders";
import { PaymentProofs } from "./collections/PaymentProofs";
import { ProductCollections } from "./collections/ProductCollections";
import { Products } from "./collections/Products";
import { Users } from "./collections/Users";
import { CodeSnippets } from "./globals/CodeSnippets";
import { StoreSettings } from "./globals/StoreSettings";

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

export default buildConfig({
  // Empty by default: upload URLs are then stored relative (`/api/media/file/…`)
  // and work from any host — localhost, a preview domain, or production.
  // Set PAYLOAD_SERVER_URL only if you need absolute URLs (e.g. emails).
  serverURL: process.env.PAYLOAD_SERVER_URL ?? "",
  secret: process.env.PAYLOAD_SECRET ?? "gift-heritage-dev-secret-change-me",
  admin: {
    user: Users.slug,
    importMap: { baseDir: path.resolve(dirname) },
    meta: {
      titleSuffix: "— Gift Heritage Nepal",
    },
    components: {
      // Shopify-style home replaces Payload's default dashboard
      views: {
        dashboard: {
          Component: "/components/admin/Dashboard#Dashboard",
        },
      },
      // warn when the admin is embedded: third-party cookie blocking breaks sign-in
      beforeLogin: ["/components/admin/IframeNotice#IframeNotice"],
      // sidebar: "Home" row above the groups, count badges on the rows that
      // need a decision
      beforeNavLinks: ["/components/admin/NavHome#NavHome"],
      afterNavLinks: ["/components/admin/NavBadges#NavBadges"],
      graphics: {
        Logo: "/components/admin/Brand#BrandLogo",
        Icon: "/components/admin/Brand#BrandIcon",
      },
    },
  },
  collections: [
    Products,
    ProductCollections,
    Occasions,
    Orders,
    PaymentProofs,
    Discounts,
    Announcements,
    Media,
    Users,
  ],
  globals: [CodeSnippets, StoreSettings],
  editor: lexicalEditor(),
  db: sqliteAdapter({
    client: { url: process.env.DATABASE_URI ?? "file:./payload.db" },
  }),
  sharp,
  typescript: { outputFile: path.resolve(dirname, "payload-types.ts") },
});
