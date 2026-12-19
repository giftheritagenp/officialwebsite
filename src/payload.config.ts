import os from "os";
import path from "path";
import { fileURLToPath } from "url";

import { sqliteAdapter, type SQLiteAdapter } from "@payloadcms/db-sqlite";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { buildConfig, type TaskConfig } from "payload";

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
import { Redirects } from "./collections/Redirects";
import { SavedCarts } from "./collections/SavedCarts";
import { Testimonials } from "./collections/Testimonials";
import { Users } from "./collections/Users";
import { CodeSnippets } from "./globals/CodeSnippets";
import { CollectionPage, OccasionsPage } from "./globals/DirectoryPages";
import { StoreSettings } from "./globals/StoreSettings";
import { preserveCrmBookkeepingTables } from "./lib/crm/raw-schema";
import { upgradeCrmSchema } from "./lib/crm/schema-upgrade";
import { dispatchCrmEvents } from "./lib/crm/worker";
import { upgradeSeoSchema } from "./lib/seo-schema-upgrade";
import { upgradeTestimonialsSchema } from "./lib/testimonials-schema-upgrade";
import { upgradeRedirectsSchema } from "./lib/redirects/schema-upgrade";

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
        crm: {
          path: "/crm",
          Component: "/components/admin/CrmOverview#CrmOverview",
          meta: { title: "CRM", robots: { index: false, follow: false } },
        },
      },
      // Introduce the admin login and explain third-party cookie restrictions in previews.
      beforeLogin: ["/components/admin/IframeNotice#IframeNotice"],
      afterLogin: ["/components/admin/LoginWelcome#LoginWelcome"],
      // Preserve Payload's auth and drawer context while presenting the
      // requested shop-operations hierarchy in actual DOM / keyboard order.
      Nav: "/components/admin/AdminNav#AdminNav",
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
    Redirects,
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
  // Payload schedules a job every minute, but it runs only when the authenticated
  // /api/crm/worker cron tick handles the `crm` queue (see docs/crm.md).
  // Optional autorun is for a single long-lived Node server, never serverless.
  jobs: {
    access: {
      run: ({ req }) => Boolean(req.user && "role" in req.user && req.user.role === "admin"),
      queue: ({ req }) => Boolean(req.user && "role" in req.user && req.user.role === "admin"),
      cancel: ({ req }) => Boolean(req.user && "role" in req.user && req.user.role === "admin"),
    },
    ...(process.env.CRM_WORKER_AUTORUN === "true" ? {
      autoRun: [{ cron: "* * * * *", queue: "crm", limit: 1 }],
    } : {}),
    tasks: [{
      slug: "dispatchCrmEvents",
      label: "Deliver Twenty and Loops events",
      schedule: [{ cron: "* * * * *", queue: "crm" }],
      outputSchema: [{ name: "processed", type: "number", required: true }],
      handler: async ({ req }) => ({ output: { processed: await dispatchCrmEvents(req.payload) } }),
    } satisfies TaskConfig<{ input: Record<string, never>; output: { processed: number } }>],
  },
  editor: lexicalEditor(),
  db: sqliteAdapter({
    client: { url: process.env.DATABASE_URI ?? "file:./payload.db" },
    busyTimeout: 5000,
    afterSchemaInit: [preserveCrmBookkeepingTables],
  }),
  // Dev uses Payload's schema push, including the two CRM bookkeeping tables
  // above; without the hook a restart would propose deleting webhook receipts
  // and privacy tombstones. Production uses additive SQL, never schema push.
  onInit: async (payload) => {
    if (process.env.NEXT_PHASE === "phase-production-build") return;
    if (process.env.NODE_ENV === "production") {
      await upgradeSeoSchema(payload.db as unknown as SQLiteAdapter);
      await upgradeTestimonialsSchema(payload.db as unknown as SQLiteAdapter);
      await upgradeRedirectsSchema(payload.db as unknown as SQLiteAdapter);
    }
    await upgradeCrmSchema(payload.db as unknown as SQLiteAdapter);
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
