import type { Client } from "@libsql/client";
import type { SQLiteAdapter } from "@payloadcms/db-sqlite";
import config from "@payload-config";
import { getPayload } from "payload";

import { previewTwentyBackfill, queueTwentyBackfill, retryBlockedEvent } from "@/lib/crm/admin-queue";
import { matchesOrigin } from "@/lib/crm/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const respond = (body: Record<string, unknown>, status = 200) => Response.json(body, { status, headers });

/** Narrow staff-only operations: preview/backfill Twenty queue entries or
 * retry exactly one blocked outbox event. No provider call, credentials,
 * customer identifiers, or outbound email may come from this endpoint. */
export async function POST(request: Request) {
  if (request.headers.get("x-crm-admin-action") !== "queue" || !matchesOrigin(request)) return respond({ ok: false }, 403);
  let body: unknown;
  try {
    if (Number(request.headers.get("content-length") ?? "0") > 1200) return respond({ ok: false }, 413);
    const raw = await request.text();
    if (raw.length > 1200) return respond({ ok: false }, 413);
    body = JSON.parse(raw);
  } catch { return respond({ ok: false }, 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return respond({ ok: false }, 400);
  const input = body as Record<string, unknown>;
  if (!["preview", "backfill", "retry"].includes(String(input.action))) return respond({ ok: false }, 400);
  try {
    const payload = await getPayload({ config });
    const { user } = await payload.auth({ headers: request.headers });
    if (!user || typeof user !== "object" || !("role" in user) || user.role !== "admin") {
      return respond({ ok: false }, 403);
    }
    const db = (payload.db as unknown as SQLiteAdapter).client as Client;
    if (input.action === "preview") {
      return respond({ ok: true, ...(await previewTwentyBackfill(db)) });
    }
    if (process.env.CRM_ERASURE_WINDOW === "true") {
      return respond({ ok: false, message: "Queue changes are paused during a privacy erasure." }, 409);
    }
    if (input.action === "backfill") {
      if (input.confirm !== "QUEUE TWENTY ONLY" || input.backupConfirmed !== true) {
        return respond({ ok: false, message: "Confirm the backup and Twenty-only backfill." }, 400);
      }
      if (!process.env.CRM_HMAC_SECRET || process.env.CRM_HMAC_SECRET.length < 32) {
        return respond({ ok: false, message: "Configure the stable CRM HMAC secret before backfilling." }, 409);
      }
      return respond({ ok: true, ...(await queueTwentyBackfill(db)) });
    }
    const id = input.id;
    if (typeof id !== "number" || !Number.isSafeInteger(id) || id < 1 || input.confirm !== `RETRY ${id}`) {
      return respond({ ok: false, message: "Confirm the exact blocked event ID." }, 400);
    }
    const result = await retryBlockedEvent(db, id, input.providerChecked === true);
    return respond(result, result.ok ? 200 : 409);
  } catch {
    console.error("[crm] Admin queue operation failed; inspect the database before retrying.");
    return respond({ ok: false, message: "Queue operation unavailable; check the CRM upgrade and database." }, 503);
  }
}
