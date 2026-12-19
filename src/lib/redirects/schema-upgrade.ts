import type { SQLiteAdapter } from "@payloadcms/db-sqlite";

/** Additive SQLite schema upgrade for production databases (where Payload's
 * development schema push is intentionally disabled). */
export async function upgradeRedirectsSchema(adapter: SQLiteAdapter): Promise<void> {
  const tx = await adapter.client.transaction("write");
  try {
    const tables = await tx.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'products'");
    if (!tables.rows.length) throw new Error("An initialized Payload database is required before creating redirects.");

    await tx.execute(`CREATE TABLE IF NOT EXISTS redirects (
      id integer PRIMARY KEY NOT NULL,
      source text NOT NULL,
      destination text,
      status_code text DEFAULT '301' NOT NULL,
      active integer DEFAULT true,
      regex integer DEFAULT false,
      ignore_case integer DEFAULT false,
      ignore_query_params integer DEFAULT true,
      ignore_trailing_slash integer DEFAULT true,
      preserve_query integer DEFAULT true,
      category text DEFAULT 'general',
      priority integer DEFAULT 10,
      hits integer DEFAULT 0,
      last_hit_at text,
      auto_created integer DEFAULT false,
      notes text,
      updated_at text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
      created_at text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
    )`);
    await tx.execute("CREATE UNIQUE INDEX IF NOT EXISTS redirects_source_idx ON redirects (source)");
    await tx.execute("CREATE INDEX IF NOT EXISTS redirects_updated_at_idx ON redirects (updated_at)");
    await tx.execute("CREATE INDEX IF NOT EXISTS redirects_created_at_idx ON redirects (created_at)");

    const relationColumns = new Set((await tx.execute("PRAGMA table_info('payload_locked_documents_rels')"))
      .rows.map((row) => String(row.name)));
    if (!relationColumns.has("redirects_id")) {
      await tx.execute("ALTER TABLE payload_locked_documents_rels ADD COLUMN redirects_id integer REFERENCES redirects(id) ON DELETE CASCADE");
    }
    await tx.execute("CREATE INDEX IF NOT EXISTS payload_locked_documents_rels_redirects_id_idx ON payload_locked_documents_rels (redirects_id)");
    await tx.commit();
  } catch (error) {
    await tx.rollback();
    throw error;
  }
}
