import type { PostgresAdapter } from "@payloadcms/db-postgres";
import type { SQLiteAdapter } from "@payloadcms/db-sqlite";

/**
 * `vercelBlobStorage` (via `cloudStoragePlugin`) adds these hidden fields to the
 * collections it adapts once `BLOB_READ_WRITE_TOKEN` is set:
 *
 * - `media`: `_objectKey` (column `_objectkey`)
 * - `payment-proofs` (table `payment_proofs`): `_objectKey` (`_objectkey`) and
 *   `prefix` (`prefix`, default `'payment-proofs'` because of its plugin prefix)
 *
 * On Vercel/Neon the schema was first created before Blob storage was enabled
 * (and the plugin was disabled without a token, so it injected no fields). The
 * empty-database `pushDevSchema` bootstrap only runs when the database has zero
 * tables, so enabling Blob later leaves those columns missing. Every query that
 * selects `media` (including `?issue-client-upload=1`, which runs `payload.find`
 * to dedupe filenames) then fails with an undefined-column SQL error and the
 * admin shows "Failed to initialize Vercel Blob Client Upload".
 *
 * These upgrades are strictly additive and idempotent: nullable columns only,
 * no table rewrites, no drops, and `IF EXISTS` guards so an uninitialized
 * database is left untouched for the normal bootstrap/migration flow.
 */

const POSTGRES_STATEMENTS = [
  'ALTER TABLE IF EXISTS "media" ADD COLUMN IF NOT EXISTS "_objectkey" varchar',
  'ALTER TABLE IF EXISTS "payment_proofs" ADD COLUMN IF NOT EXISTS "_objectkey" varchar',
  "ALTER TABLE IF EXISTS \"payment_proofs\" ADD COLUMN IF NOT EXISTS \"prefix\" varchar DEFAULT 'payment-proofs'",
] as const;

export async function upgradeMediaStorageSchemaPostgres(
  adapter: PostgresAdapter,
): Promise<void> {
  for (const statement of POSTGRES_STATEMENTS) {
    await adapter.pool.query(statement);
  }
}

export async function upgradeMediaStorageSchemaSqlite(
  adapter: SQLiteAdapter,
): Promise<void> {
  const tx = await adapter.client.transaction("write");
  try {
    const columns = async (table: string) => {
      const tables = await tx.execute(
        `SELECT name FROM sqlite_master WHERE type = 'table' AND name = '${table}'`,
      );
      if (!tables.rows.length) return null;
      const info = await tx.execute(`PRAGMA table_info('${table}')`);
      return new Set(info.rows.map((row) => String(row.name)));
    };

    const mediaColumns = await columns("media");
    if (mediaColumns && !mediaColumns.has("_objectkey")) {
      await tx.execute('ALTER TABLE "media" ADD COLUMN "_objectkey" text');
    }

    const paymentProofColumns = await columns("payment_proofs");
    if (paymentProofColumns) {
      if (!paymentProofColumns.has("_objectkey")) {
        await tx.execute('ALTER TABLE "payment_proofs" ADD COLUMN "_objectkey" text');
      }
      if (!paymentProofColumns.has("prefix")) {
        await tx.execute(
          'ALTER TABLE "payment_proofs" ADD COLUMN "prefix" text DEFAULT \'payment-proofs\'',
        );
      }
    }

    await tx.commit();
  } catch (error) {
    await tx.rollback();
    throw error;
  }
}
