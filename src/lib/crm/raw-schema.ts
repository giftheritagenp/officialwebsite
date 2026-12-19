import type { SQLiteSchemaHook } from "@payloadcms/db-sqlite";
import { index, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** These two keyed tables intentionally have no public Payload collection.
 * Include them in the dev schema or Drizzle's next push will propose DROPPING
 * them (and block startup on a data-loss prompt). Production is upgraded by
 * the additive SQL in schema-upgrade.ts, never by a dev schema push. */
export const preserveCrmBookkeepingTables: SQLiteSchemaHook = ({ schema }) => ({
  ...schema,
  tables: {
    ...schema.tables,
    crm_webhook_receipts: sqliteTable("crm_webhook_receipts", {
      id: text("id").primaryKey().notNull(),
      event_name: text("event_name").notNull(),
      received_at: text("received_at").notNull(),
      processed_at: text("processed_at"),
    }, (table) => [index("crm_webhook_receipts_received_at_idx").on(table.received_at)]),
    crm_erased_contacts: sqliteTable("crm_erased_contacts", {
      email_hash: text("email_hash").primaryKey().notNull(),
      erased_at: text("erased_at").notNull(),
      mode: text("mode").notNull(),
    }),
  },
});
