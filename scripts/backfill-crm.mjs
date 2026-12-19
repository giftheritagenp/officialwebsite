#!/usr/bin/env node
/** Recover missed Payload → Twenty outbox inserts without running the Payload
 * CLI/transpiler or making any remote calls. Never sends historical marketing
 * events, receipts, or abandoned-cart reminders. Re-run safely after an outage. */
import { createClient } from "@libsql/client";

const uri = process.env.DATABASE_URI;
if (!uri || !uri.startsWith("file:")) throw new Error("Set DATABASE_URI to the backed-up Payload SQLite file explicitly.");
const client = createClient({ url: uri });
try {
  const required = await client.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='crm_events'");
  if (!required.rows.length) throw new Error("Run cms:crm:upgrade before backfilling.");
  const orders = await client.execute("SELECT id, updated_at FROM orders WHERE coalesce(personal_data_erased, 0)=0 ORDER BY id");
  const customers = await client.execute("SELECT id, updated_at, marketing_status FROM customers ORDER BY id");
  console.log(`Source rows: ${orders.rows.length} orders, ${customers.rows.length} customer profiles.`);
  if (!process.argv.includes("--apply")) {
    console.log("Dry-run only. Back up the DB, then pass --apply to add missing Twenty outbox entries.");
    process.exitCode = 0;
  } else {
    let added = 0;
    const now = new Date().toISOString();
    for (const order of orders.rows) {
      const key = `twenty:order:${order.id}:${order.updated_at}`;
      const result = await client.execute({
        sql: "INSERT OR IGNORE INTO crm_events(event_key, kind, reference_id, state, next_attempt_at, attempts) VALUES(?, 'twenty-order', ?, 'pending', ?, 0)",
        args: [key, order.id, now],
      });
      added += result.rowsAffected;
    }
    for (const customer of customers.rows) {
      const key = `twenty:customer:${customer.id}:${customer.updated_at}`;
      const result = await client.execute({
        sql: "INSERT OR IGNORE INTO crm_events(event_key, kind, reference_id, state, next_attempt_at, attempts) VALUES(?, 'twenty-customer', ?, 'pending', ?, 0)",
        args: [key, customer.id, now],
      });
      added += result.rowsAffected;
      if (process.argv.includes("--loops-contacts") && customer.marketing_status !== "unknown") {
        const result = await client.execute({
          sql: "INSERT OR IGNORE INTO crm_events(event_key, kind, reference_id, state, next_attempt_at, attempts) VALUES(?, 'loops-contact', ?, 'pending', ?, 0)",
          args: [`loops:contact:${customer.id}:${customer.updated_at}`, customer.id, now],
        });
        added += result.rowsAffected;
      }
    }
    console.log(`Added ${added} missing outbox entries. No provider was contacted.`);
  }
} finally {
  client.close();
}
