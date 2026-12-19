import type { SQLiteAdapter } from "@payloadcms/db-sqlite";

/** Payload pushes collection schemas only in development. Upgrade existing
 * production SQLite stores additively, without dropping any existing tables
 * or requiring the development schema push on live customer data. */
export async function upgradeTestimonialsSchema(adapter: SQLiteAdapter): Promise<void> {
  const tx = await adapter.client.transaction("write");
  try {
    const tables = await tx.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'payload_locked_documents_rels'");
    if (!tables.rows.length) throw new Error("An existing Payload database is required before upgrading testimonials.");

    await tx.execute(`CREATE TABLE IF NOT EXISTS testimonials (
      id integer PRIMARY KEY NOT NULL,
      customer_name text NOT NULL,
      rating text NOT NULL,
      content text NOT NULL,
      bought_product text NOT NULL,
      updated_at text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
      created_at text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
    )`);
    await tx.execute("CREATE INDEX IF NOT EXISTS testimonials_updated_at_idx ON testimonials (updated_at)");
    await tx.execute("CREATE INDEX IF NOT EXISTS testimonials_created_at_idx ON testimonials (created_at)");

    const columns = await tx.execute("PRAGMA table_info('payload_locked_documents_rels')");
    if (!columns.rows.some((row) => row.name === "testimonials_id")) {
      await tx.execute("ALTER TABLE payload_locked_documents_rels ADD COLUMN testimonials_id integer REFERENCES testimonials(id) ON DELETE CASCADE");
    }
    await tx.execute("CREATE INDEX IF NOT EXISTS payload_locked_documents_rels_testimonials_id_idx ON payload_locked_documents_rels (testimonials_id)");
    await tx.commit();
  } catch (error) {
    await tx.rollback();
    throw error;
  }
}
