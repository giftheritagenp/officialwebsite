import { createClient } from "@libsql/client";
import { upgradeCrmSchema } from "../src/lib/crm/schema-upgrade.ts";

/** Back up the production SQLite database first. Additive and idempotent; also
 * runs on production Payload startup if the pre-build step was missed. */
const client = createClient({ url: process.env.DATABASE_URI ?? "file:./payload.db" });
try {
  await upgradeCrmSchema({ client });
  console.log("CRM SQLite schema ready (customers, consent, carts, outbox, document locks).");
} finally {
  client.close();
}
