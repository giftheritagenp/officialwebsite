#!/usr/bin/env node
/** Explicit, single-record replay after correcting a schema/key/rate error.
 * Never retry a privacy-erased event, and never replay an email without
 * confirming whether Loops already queued it (24-hour key protection). */
import { createClient } from "@libsql/client";

const id = Number(process.argv.find((arg) => /^--id=\d+$/.test(arg))?.split("=")[1]);
if (!Number.isSafeInteger(id) || id < 1 || !process.env.DATABASE_URI?.startsWith("file:")) {
  throw new Error("Set DATABASE_URI and pass a single numeric --id=<event-id>.");
}
const client = createClient({ url: process.env.DATABASE_URI });
try {
  const found = await client.execute({ sql: "SELECT kind, state, error_code FROM crm_events WHERE id=?", args: [id] });
  const event = found.rows[0];
  if (!event) throw new Error("No such outbox event.");
  if (event.error_code === "ERASED") throw new Error("Privacy-erased events cannot be replayed.");
  console.log(`Event ${id}: ${event.kind}, ${event.state}, ${event.error_code ?? "no error"}.`);
  if (!process.argv.includes("--apply")) console.log("Dry-run; pass --apply after checking upstream delivery state.");
  else {
    if (event.state !== "blocked") throw new Error("Only blocked events can be explicitly retried.");
    await client.execute({
      sql: "UPDATE crm_events SET state='pending', attempts=0, processing_at=NULL, error_code=NULL, next_attempt_at=? WHERE id=? AND state='blocked' AND coalesce(error_code,'')!='ERASED'",
      args: [new Date().toISOString(), id],
    });
    console.log("Requeued one event. An active Payload CRM worker will process it.");
  }
} finally { client.close(); }
