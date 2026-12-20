import os from "os";
import path from "path";
import { fileURLToPath } from "url";

import { pushDevSchema } from "@payloadcms/drizzle";
import { postgresAdapter, type PostgresAdapter } from "@payloadcms/db-postgres";
import { sqliteAdapter, type SQLiteAdapter } from "@payloadcms/db-sqlite";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { s3Storage } from "@payloadcms/storage-s3";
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

const r2Vars = [
  process.env.R2_ACCOUNT_ID,
  process.env.R2_ACCESS_KEY_ID,
  process.env.R2_SECRET_ACCESS_KEY,
  process.env.R2_BUCKET,
];
const r2Configured = r2Vars.every(Boolean);
const r2PartiallyConfigured = r2Vars.some(Boolean) && !r2Configured;
if (r2PartiallyConfigured) {
  throw new Error("R2 configuration is incomplete. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET together.");
}
const r2PublicUrl = process.env.R2_PUBLIC_URL?.replace(/\/$/, "");
if (r2Configured && !r2PublicUrl) {
  throw new Error("R2_PUBLIC_URL must be set when R2 storage is configured (for example, your public media domain).");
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
    Testimonials,
    Announcements,
    Media,
    Users,
  ],
  globals: [CodeSnippets, StoreSettings, CollectionPage, OccasionsPage],
  editor: lexicalEditor(),
  plugins: [
    s3Storage({
      enabled: r2Configured,
      bucket: process.env.R2_BUCKET ?? "disabled",
      collections: {
        media: {
          // Generate URLs for the public R2 custom domain, not the private S3 API endpoint.
          generateFileURL: ({ filename: fileName, prefix }) => {
            const key = [prefix, fileName]
              .filter(Boolean)
              .flatMap((part) => String(part).split("/"))
              .map(encodeURIComponent)
              .join("/");
            return `${r2PublicUrl}/${key}`;
          },
        },
      },
      // Client-to-R2 uploads bypass Vercel's 4.5 MB serverless request limit.
      // Restrict the R2 bucket's CORS origins to the production/preview sites.
      clientUploads: true,
      config: {
        region: "auto",
        endpoint: process.env.R2_ACCOUNT_ID
          ? `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
          : "https://invalid.r2.cloudflarestorage.com",
        credentials: {
          accessKeyId: process.env.R2_ACCESS_KEY_ID ?? "disabled",
          secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? "disabled",
        },
      },
    }),
  ],
  db: dbAdapter,
  // Production schema changes use additive SQL, never destructive schema push.
  onInit: async (payload) => {
    const isOptedInEmptyPostgresBootstrap =
      process.env.PAYLOAD_INIT_EMPTY_POSTGRES === "true" && usesPostgres;
    // Normally Payload must not query or mutate the database while Next is
    // collecting static pages. The one explicitly opted-in empty-Postgres
    // bootstrap is the exception: initialize its schema before build-time CMS
    // reads, otherwise every generated page observes missing tables.
    if (process.env.NEXT_PHASE === "phase-production-build" && !isOptedInEmptyPostgresBootstrap) return;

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

    if (process.env.NODE_ENV === "production" && !usesPostgres) {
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
