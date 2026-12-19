import type { SQLiteAdapter } from "@payloadcms/db-sqlite";

/** Add the current customer-directory phone field to stores created by the older
 * CRM schema. Keep legacy columns and records intact; production never relies
 * on Payload's development-only schema push. */
export async function upgradeCustomersSchema(adapter: SQLiteAdapter): Promise<void> {
  const tx = await adapter.client.transaction("write");
  try {
    const tables = await tx.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'customers'");
    if (!tables.rows.length) {
      throw new Error("An existing Payload customers table is required before upgrading the customer directory.");
    }
    const columns = await tx.execute("PRAGMA table_info('customers')");
    if (!columns.rows.some((row) => row.name === "phone")) {
      await tx.execute("ALTER TABLE customers ADD COLUMN phone text");
    }
    await tx.commit();
  } catch (error) {
    await tx.rollback();
    throw error;
  }
}
