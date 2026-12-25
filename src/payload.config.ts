import os from "os";
import path from "path";
import { fileURLToPath } from "url";

import { pushDevSchema } from "@payloadcms/drizzle";
import { postgresAdapter, type PostgresAdapter } from "@payloadcms/db-postgres";
import { sqliteAdapter, type SQLiteAdapter } from "@payloadcms/db-sqlite";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { vercelBlobStorage } from "@payloadcms/storage-vercel-blob";
import { buildConfig } from "payload";

import { Announcements } from "./collections/Announcements";
import { BlogPosts } from "./collections/BlogPosts";
import { Customers } from "./collections/Customers";
import { Discounts } from "./collections/Discounts";
import { Media } from "./collections/Media";
import { Occasions } from "./collections/Occasions";
import { Orders } from "./collections/Orders";
import { PaymentProofs } from "./collections/PaymentProofs";
import { ProductCollections } from "./collections/ProductCollections";
import { Products } from "./collections/Products";
import { Redirects } from "./collections/Redirects";
import { Testimonials } from "./collections/Testimonials";
import { Users } from "./collections/Users";
import { CodeSnippets } from "./globals/CodeSnippets";
import { CollectionPage, OccasionsPage } from "./globals/DirectoryPages";
import { StoreSettings } from "./globals/StoreSettings";
import { upgradeCustomersSchema } from "./lib/customers-schema-upgrade";
import {
  privatePaymentProofBlobCollection,
  publicMediaBlobCollection,
} from "./lib/media-storage";
import {
  upgradeMediaStorageSchemaPostgres,
  upgradeMediaStorageSchemaSqlite,
} from "./lib/media-storage-schema-upgrade";
import { upgradeSeoSchema } from "./lib/seo-schema-upgrade";
import { upgradeTestimonialsSchema } from "./lib/testimonials-schema-upgrade";
import { upgradeRedirectsSchema } from "./lib/redirects/schema-upgrade";

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

const isProductionBuild = process.env.NEXT_PHASE === "phase-production-build";
const isVercelRuntime = process.env.VERCEL === "1" && !isProductionBuild;
const configuredDatabaseURI = process.env.DATABASE_URI?.trim();

// SQLite is a useful local default, but a Vercel function's filesystem is
// ephemeral and cannot be the CMS database. Fail clearly rather than rendering
// a storefront backed by an accidental per-instance/empty SQLite database.
if (isVercelRuntime && !configuredDatabaseURI) {
  throw new Error(
    "Vercel CMS is not configured: set DATABASE_URI to a persistent PostgreSQL connection string (for example, Neon). See docs/cms.md.",
  );
}
if (
  isVercelRuntime &&
  !(configuredDatabaseURI?.toLowerCase().startsWith("postgres://") ||
    configuredDatabaseURI?.toLowerCase().startsWith("postgresql://"))
) {
  throw new Error(
    "Vercel CMS requires PostgreSQL: DATABASE_URI must start with postgres:// or postgresql://. SQLite is not persistent on Vercel.",
  );
}

const databaseURI = configuredDatabaseURI || "file:./payload.db";
const configuredPayloadSecret = process.env.PAYLOAD_SECRET?.trim();
if (isVercelRuntime && (!configuredPayloadSecret || configuredPayloadSecret.length < 32)) {
  throw new Error(
    "Vercel CMS is not configured securely: set PAYLOAD_SECRET to a random value of at least 32 characters in every Vercel environment used by the app.",
  );
}
const usesPostgres = /^postgres(?:ql)?:\/\//i.test(databaseURI);
const dbAdapter = usesPostgres
  ? postgresAdapter({ pool: { connectionString: databaseURI } })
  : sqliteAdapter({ client: { url: databaseURI }, busyTimeout: 5000 });

// Vercel Blob object storage serves CMS uploads when BLOB_READ_WRITE_TOKEN is
// set (usually added by Vercel when Blob storage is attached to the project).
// Without it, local storage remains enabled, which keeps local development and
// builds without Blob credentials usable.
const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim() || undefined;
const blobConfigured = Boolean(blobToken);
if (isVercelRuntime && !blobConfigured) {
  throw new Error(
    "Vercel CMS media storage is not configured: set BLOB_READ_WRITE_TOKEN (Vercel Blob). See docs/vercel-blob-storage.md.",
  );
}

export default buildConfig({
  // Empty by default: upload URLs are then stored relative (`/api/media/file/…`)
  // and work from any host — localhost, a preview domain, or production.
  // Set PAYLOAD_SERVER_URL only if you need absolute URLs (e.g. emails).
  serverURL: process.env.PAYLOAD_SERVER_URL ?? "",
  secret: configuredPayloadSecret ?? "gift-heritage-dev-secret-change-me",
  admin: {
    user: Users.slug,
    // The admin is a light-only design: custom.scss defines the white canvas
    // (#ffffff) only for the light palette. Leave the theme on 'all' and the
    // OS/cookie preference flips data-theme to dark, which repaints the
    // dashboard background with Payload's dark elevation colours instead.
    theme: "light",
    // Keep the account control local and visible on small headers. The default
    // gravatar image can be blocked or fail to load, leaving an empty link.
    avatar: "default",
    importMap: { baseDir: path.resolve(dirname) },
    meta: {
      titleSuffix: "— Gift Heritage Nepal",
      // The brand mark in the browser tab and on the admin shell.
      icons: [
        { rel: "icon", url: "/brand/website-logo.svg", type: "image/svg+xml" },
        { rel: "apple-touch-icon", url: "/brand/website-logo-180.png" },
      ],
    },
    components: {
      // Shopify-style home replaces Payload's default dashboard
      views: {
        dashboard: {
          Component: "/components/admin/Dashboard#Dashboard",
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
        Icon: "/components/admin/Brand#BrandLogo",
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
    Testimonials,
    Announcements,
    Media,
    Users,
  ],
  globals: [CodeSnippets, StoreSettings, CollectionPage, OccasionsPage],
  editor: lexicalEditor(),
  plugins: [
    // Public storefront imagery and videos. Client uploads go straight from
    // the admin browser to Blob, bypassing Vercel's 4.5 MB request-body limit.
    // Media is intentionally public, so emit direct Blob URLs containing each
    // record's _objectKey instead of proxying reads through the local-file route
    // on Vercel's ephemeral filesystem. Payment proofs remain access-controlled
    // through Payload's static handler in the separate plugin below.
    vercelBlobStorage({
      enabled: blobConfigured,
      token: blobToken,
      collections: {
        media: publicMediaBlobCollection,
      },
      clientUploads: true,
    }),
    // Bank-transfer receipts live on the same storage but with unguessable
    // object keys. They are uploaded server-side from checkout, so the random
    // suffix always applies and the URL only ever appears in staff-only
    // records. See docs/vercel-blob-storage.md for the privacy model.
    vercelBlobStorage({
      enabled: blobConfigured,
      token: blobToken,
      collections: {
        "payment-proofs": privatePaymentProofBlobCollection,
      },
      addRandomSuffix: true,
    }),
  ],
  db: dbAdapter,
  // Production schema changes use additive SQL, never destructive schema push.
  onInit: async (payload) => {
    const isOptedInEmptyPostgresBootstrap =
      process.env.PAYLOAD_INIT_EMPTY_POSTGRES === "true" && usesPostgres;
    // One-time bootstrap for an explicitly opted-in, completely empty Neon DB.
    // Refuse to push into any non-empty schema; normal production deploys stay
    // migration-driven and never auto-sync their database schema.
    if (isOptedInEmptyPostgresBootstrap) {
      const adapter = payload.db as unknown as PostgresAdapter;
      const existingTables = await adapter.pool.query<{ table_name: string }>(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'",
      );
      if (existingTables.rows.length === 0) {
        payload.logger.warn("[payload] Initializing Payload schema in the opted-in empty PostgreSQL database.");
        await pushDevSchema(adapter as never);
      } else {
        payload.logger.info("[payload] Skipping empty-Postgres bootstrap because the database already contains tables.");
      }
    }

    // Existing Neon databases predate enabling Vercel Blob, so their `media` and
    // `payment_proofs` tables lack the plugin's `_objectkey`/`prefix` columns.
    // Apply these additive columns during build and runtime init so uploads
    // work as soon as the deployment (or current one, at build time) runs.
    if (usesPostgres) {
      try {
        await upgradeMediaStorageSchemaPostgres(payload.db as unknown as PostgresAdapter);
        payload.logger.info("[media-storage] Verified Vercel Blob storage columns in PostgreSQL.");
      } catch (error) {
        payload.logger.error({ err: error, msg: "[media-storage] Could not verify PostgreSQL Blob storage columns" });
      }
    }

    // Normally Payload must not query or mutate the database while Next is
    // collecting static pages (apart from the opted-in bootstrap and the
    // additive Blob column check above).
    if (process.env.NEXT_PHASE === "phase-production-build") return;

    if (process.env.NODE_ENV === "production" && !usesPostgres) {
      await upgradeMediaStorageSchemaSqlite(payload.db as unknown as SQLiteAdapter);
      await upgradeSeoSchema(payload.db as unknown as SQLiteAdapter);
      await upgradeCustomersSchema(payload.db as unknown as SQLiteAdapter);
      await upgradeTestimonialsSchema(payload.db as unknown as SQLiteAdapter);
      await upgradeRedirectsSchema(payload.db as unknown as SQLiteAdapter);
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
