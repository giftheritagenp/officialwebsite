import { createClient } from "@libsql/client";
import { upgradeSeoSchema } from "../src/lib/seo-schema-upgrade.ts";

/** Optional pre-build step against an existing, backed-up persistent SQLite
 * database. Runtime startup also applies this idempotent upgrade in production.
 * The helper needs only a SQLite client; Payload's CLI cannot safely run its
 * development schema push against a production database. */
const client = createClient({ url: process.env.DATABASE_URI ?? "file:./payload.db" });
try {
  await upgradeSeoSchema({ client });
  console.log("SEO schema ready: products, blog posts, Collection page and Occasions page.");
} finally {
  client.close();
}
