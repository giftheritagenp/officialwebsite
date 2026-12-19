import type { SQLiteAdapter } from "@payloadcms/db-sqlite";
import type { Payload } from "payload";

import { normalizedEmail } from "./consent";
import { erasedEmailHash } from "./tokens";

/** A keyed tombstone prevents historic order backfills from recreating a
 * deleted CRM profile, without storing the plaintext email in the registry. */
export async function isErased(payload: Payload, email: string): Promise<boolean> {
  const client = (payload.db as unknown as SQLiteAdapter).client;
  const found = await client.execute({
    sql: "SELECT 1 FROM crm_erased_contacts WHERE email_hash=? LIMIT 1",
    args: [erasedEmailHash(normalizedEmail(email))],
  });
  return found.rows.length > 0;
}

export async function suppressErasedEmail(payload: Payload, email: string, mode: "anonymize" | "delete"): Promise<void> {
  const client = (payload.db as unknown as SQLiteAdapter).client;
  await client.execute({
    sql: "INSERT INTO crm_erased_contacts(email_hash, erased_at, mode) VALUES(?, ?, ?) ON CONFLICT(email_hash) DO NOTHING",
    args: [erasedEmailHash(normalizedEmail(email)), new Date().toISOString(), mode],
  });
}

/** Transactional-only email does not require Twenty. Refuse to skip a Twenty
 * erase if any sync for these source IDs was ever ATTEMPTED: a timeout might
 * have written a record even when the event is not marked delivered. */
export async function twentySyncAttempted(payload: Payload, customerId: number | null, orderIds: number[]): Promise<boolean> {
  const client = (payload.db as unknown as SQLiteAdapter).client;
  const refs = [
    ...(customerId == null ? [] : [{ kind: "twenty-customer", id: customerId }]),
    ...orderIds.map((id) => ({ kind: "twenty-order", id })),
  ];
  for (const ref of refs) {
    const found = await client.execute({
      sql: "SELECT 1 FROM crm_events WHERE kind=? AND reference_id=? AND attempts>0 LIMIT 1",
      args: [ref.kind, ref.id],
    });
    if (found.rows.length) return true;
  }
  return false;
}
