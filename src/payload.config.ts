import os from "os";
import path from "path";
import { fileURLToPath } from "url";

import { sqliteAdapter, type SQLiteAdapter } from "@payloadcms/db-sqlite";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { buildConfig } from "payload";

import { Announcements } from "./collections/Announcements";
import { BlogPosts } from "./collections/BlogPosts";
import { CrmEvents } from "./collections/CrmEvents";
import { Customers } from "./collections/Customers";
import { Discounts } from "./collections/Discounts";
import { Media } from "./collections/Media";
import { Occasions } from "./collections/Occasions";
import { Orders } from "./collections/Orders";
import { PaymentProofs } from "./collections/PaymentProofs";
import { ProductCollections } from "./collections/ProductCollections";
import { Products } from "./collections/Products";
import { SavedCarts } from "./collections/SavedCarts";
import { Testimonials } from "./collections/Testimonials";
import { Users } from "./collections/Users";
import { CodeSnippets } from "./globals/CodeSnippets";
import { CollectionPage, OccasionsPage } from "./globals/DirectoryPages";
import { StoreSettings } from "./globals/StoreSettings";
import { upgradeCrmSchema } from "./lib/crm/schema-upgrade";
import { upgradeSeoSchema } from "./lib/seo-schema-upgrade";
import { upgradeTestimonialsSchema } from "./lib/testimonials-schema-upgrade";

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
    BlogPosts,
    Orders,
    PaymentProofs,
    Discounts,
    Customers,
    SavedCarts,
    CrmEvents,
    Testimonials,
    Announcements,
    Media,
    Users,
  ],
  globals: [CodeSnippets, StoreSettings, CollectionPage, OccasionsPage],
  editor: lexicalEditor(),
  db: sqliteAdapter({
    client: { url: process.env.DATABASE_URI ?? "file:./payload.db" },
    busyTimeout: 5000,
  }),
  // Dev uses Payload's schema push. In production, apply only this additive
  // upgrade; never enable an unrestricted runtime schema push on live data.
  onInit: async (payload) => {
    if (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") {
      await upgradeSeoSchema(payload.db as unknown as SQLiteAdapter);
      await upgradeTestimonialsSchema(payload.db as unknown as SQLiteAdapter);
      await upgradeCrmSchema(payload.db as unknown as SQLiteAdapter);
    }
  },
  // No Sharp pipeline: Payload otherwise re-encodes animated GIF/WebP/TIFF
  // even when no resize is configured. Header probes still read dimensions;
  // original photo, animation and video bytes are saved unmodified.
  // Stream large uploads to disk instead of buffering entire videos in RAM.
  upload: {
    useTempFiles: true,
    tempFileDir: path.join(os.tmpdir(), "gift-heritage-uploads"),
    limits: { fileSize: 256 * 1024 * 1024 },
    requestSizeLimit: 257 * 1024 * 1024,
  },
  typescript: { outputFile: path.resolve(dirname, "payload-types.ts") },
});
