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
