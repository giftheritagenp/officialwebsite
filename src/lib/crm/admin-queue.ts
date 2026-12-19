import type { Client } from "@libsql/client";

/** Read-only counts; never include customer emails, payloads or provider
 * secrets. Historic email, receipt and cart events are NEVER backfilled. */
export async function previewTwentyBackfill(db: Client) {
  const [orders, customers] = await Promise.all([
    db.execute(`SELECT count(*) AS n FROM orders o
      WHERE coalesce(o.personal_data_erased,0)=0 AND NOT EXISTS (
        SELECT 1 FROM crm_events e WHERE e.event_key='twenty:order:'||o.id||':'||o.updated_at)`),
    db.execute(`SELECT count(*) AS n FROM customers c WHERE NOT EXISTS (
        SELECT 1 FROM crm_events e WHERE e.event_key='twenty:customer:'||c.id||':'||c.updated_at)`),
  ]);
  return { missingOrders: Number(orders.rows[0]?.n ?? 0), missingCustomers: Number(customers.rows[0]?.n ?? 0) };
}

/** A bounded idempotent batch, so one admin click cannot hold a SQLite write
 * lock indefinitely. A repeat click handles the next batch. The only effect
 * is local outbox INSERT OR IGNORE; the dedicated runner does all delivery. */
export async function queueTwentyBackfill(db: Client) {
  const tx = await db.transaction("write");
  try {
    const orders = await tx.execute(`SELECT o.id, o.updated_at FROM orders o
      WHERE coalesce(o.personal_data_erased,0)=0 AND NOT EXISTS (
        SELECT 1 FROM crm_events e WHERE e.event_key='twenty:order:'||o.id||':'||o.updated_at)
      ORDER BY o.id LIMIT 100`);
    const customers = await tx.execute(`SELECT c.id, c.updated_at FROM customers c WHERE NOT EXISTS (
        SELECT 1 FROM crm_events e WHERE e.event_key='twenty:customer:'||c.id||':'||c.updated_at)
      ORDER BY c.id LIMIT 100`);
    const now = new Date().toISOString();
    let added = 0;
    for (const row of orders.rows) {
      const result = await tx.execute({
        sql: `INSERT OR IGNORE INTO crm_events(event_key,kind,reference_id,state,next_attempt_at,attempts)
          VALUES(?,'twenty-order',?,'pending',?,0)`,
        args: [`twenty:order:${row.id}:${row.updated_at}`, row.id, now],
      });
      added += result.rowsAffected;
    }
    for (const row of customers.rows) {
      const result = await tx.execute({
        sql: `INSERT OR IGNORE INTO crm_events(event_key,kind,reference_id,state,next_attempt_at,attempts)
          VALUES(?,'twenty-customer',?,'pending',?,0)`,
        args: [`twenty:customer:${row.id}:${row.updated_at}`, row.id, now],
      });
      added += result.rowsAffected;
    }
    await tx.commit();
    return { added, batchLimit: 200, ...(await previewTwentyBackfill(db)) };
  } catch (error) { await tx.rollback(); throw error; }
}

export async function retryBlockedEvent(db: Client, id: number, providerChecked: boolean) {
  if (!Number.isSafeInteger(id) || id < 1) return { ok: false, message: "Enter a valid event ID." };
  const found = await db.execute({
    sql: "SELECT kind,state,error_code FROM crm_events WHERE id=?", args: [id],
  });
  const event = found.rows[0];
  if (!event || event.state !== "blocked") return { ok: false, message: "Only an existing blocked event can be retried." };
  if (event.error_code === "ERASED") return { ok: false, message: "Privacy-erased events cannot be retried." };
  if (event.error_code === "RECEIPT_TOO_LATE") {
    return { ok: false, message: "This order confirmation is too late; contact the buyer manually." };
  }
  if (String(event.kind).startsWith("loops-") && !providerChecked) {
    return { ok: false, message: "Check Loops delivery history before requeueing any email event." };
  }
  if (!String(event.kind).startsWith("loops-") && !String(event.kind).startsWith("twenty-")) {
    return { ok: false, message: "Unknown event kind." };
  }
  const result = await db.execute({
    sql: `UPDATE crm_events SET state='pending',attempts=0,processing_at=NULL,
        error_code=NULL,next_attempt_at=? WHERE id=? AND state='blocked'
        AND coalesce(error_code,'') NOT IN ('ERASED','RECEIPT_TOO_LATE')`,
    args: [new Date().toISOString(), id],
  });
  return result.rowsAffected === 1
    ? { ok: true, message: "One event was requeued. The scheduled worker handles delivery." }
    : { ok: false, message: "This event changed; refresh the queue before retrying." };
}
