import type { SQLiteAdapter } from "@payloadcms/db-sqlite";
import config from "@payload-config";
import { getPayload } from "payload";

import { normalizedEmail } from "@/lib/crm/consent";
import { setProviderOptOut } from "@/lib/crm/identity";
import { verifyLoopsWebhook } from "@/lib/crm/loops-webhook";

export const runtime = "nodejs";
const MAX_BODY = 64_000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(request: Request) {
  const secret = process.env.LOOPS_SIGNING_SECRET;
  if (!secret) return Response.json({ ok: false }, { status: 503 });
  if (Number(request.headers.get("content-length") ?? "0") > MAX_BODY) return Response.json({ ok: false }, { status: 413 });
  const raw = await request.text();
  if (raw.length > MAX_BODY) return Response.json({ ok: false }, { status: 413 });
  const id = verifyLoopsWebhook(request.headers, raw, secret);
  if (!id) return Response.json({ ok: false }, { status: 401 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return Response.json({ ok: false }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return Response.json({ ok: false }, { status: 400 });
  const event = body as Record<string, unknown>;
  if (typeof event.eventName !== "string") return Response.json({ ok: false }, { status: 400 });
  const identity = event.contactIdentity;
  const email = identity && typeof identity === "object" && !Array.isArray(identity)
    && typeof (identity as Record<string, unknown>).email === "string"
    ? normalizedEmail((identity as Record<string, string>).email) : "";
  // email.unsubscribed can mean a single mailing list. Conservatively stop all
  // our marketing rather than risk emailing someone who opted out of that list.
  // Loops sends contact.unsubscribed with contact.deleted and hard bounces too;
  // process either delivery even if its paired event is delayed or missed.
  const optOut = ["contact.unsubscribed", "contact.deleted", "email.unsubscribed"].includes(event.eventName);
  const bounced = event.eventName === "email.hardBounced";
  const suppressed = event.eventName === "email.spamReported";
  if ((optOut || bounced || suppressed) && (event.webhookSchemaVersion !== "1.0.0"
    || email.length > 255 || !EMAIL.test(email))) return Response.json({ ok: false }, { status: 400 });

  try {
    const payload = await getPayload({ config });
    const client = (payload.db as unknown as SQLiteAdapter).client;
    const now = new Date().toISOString();
    const inserted = await client.execute({
      sql: "INSERT INTO crm_webhook_receipts (id, event_name, received_at) VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING",
      args: [id, event.eventName.slice(0, 100), now],
    });
    if (!inserted.rowsAffected) {
      const previous = await client.execute({ sql: "SELECT received_at, processed_at FROM crm_webhook_receipts WHERE id=?", args: [id] });
      if (previous.rows[0]?.processed_at) return Response.json({ ok: true });
      // A crashed request may leave an incomplete claim. Another delivery may
      // reclaim it after 5 min; parallel deliveries in the meantime retry.
      const recovered = await client.execute({
        sql: "UPDATE crm_webhook_receipts SET received_at=? WHERE id=? AND processed_at IS NULL AND received_at<? RETURNING id",
        args: [now, id, new Date(Date.now() - 5 * 60_000).toISOString()],
      });
      if (!recovered.rows.length) return Response.json({ ok: false }, { status: 503 });
    }
    try {
      if (optOut || bounced || suppressed) await setProviderOptOut(payload, email,
        suppressed ? "suppressed" : bounced ? "bounced" : "unsubscribed", `loops:${event.eventName}`);
      // Other signed events (including testing.testEvent) are acknowledged but
      // never interpreted as new consent. No subscribe webhook can grant it.
      await client.execute({ sql: "UPDATE crm_webhook_receipts SET processed_at=? WHERE id=?", args: [new Date().toISOString(), id] });
    } catch {
      await client.execute({ sql: "DELETE FROM crm_webhook_receipts WHERE id=? AND processed_at IS NULL", args: [id] });
      throw new Error("Webhook processing failed.");
    }
    return Response.json({ ok: true });
  } catch {
    console.error("[crm] Loops webhook could not be processed; Loops should retry.");
    return Response.json({ ok: false }, { status: 503 });
  }
}
