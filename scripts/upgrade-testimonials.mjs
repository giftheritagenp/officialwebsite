import { createClient } from "@libsql/client";
import { upgradeTestimonialsSchema } from "../src/lib/testimonials-schema-upgrade.ts";

/** Optional pre-build step for an existing, backed-up production SQLite DB.
 * Production startup also runs this idempotent, additive upgrade. */
const client = createClient({ url: process.env.DATABASE_URI ?? "file:./payload.db" });
try {
  await upgradeTestimonialsSchema({ client });
  console.log("Testimonials schema ready (collection and admin document locks).");
} finally {
  client.close();
}
