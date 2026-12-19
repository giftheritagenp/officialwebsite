import type { SQLiteAdapter } from "@payloadcms/db-sqlite";
import config from "@payload-config";
import { getPayload, type Payload } from "payload";

import { erasedCheckoutDelivery } from "@/lib/checkout/customer-details";
import { findCustomer, type SourceOrder } from "@/lib/crm/identity";
import { isErased, suppressErasedEmail, twentySyncAttempted } from "@/lib/crm/privacy";
import { LoopsClient, TwentyClient } from "@/lib/crm/providers";
import { normalizedEmail } from "@/lib/crm/consent";
import { matchesOrigin } from "@/lib/crm/request-security";

export const runtime = "nodejs";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const respond = (data: Record<string, unknown>, status = 200) => Response.json(data, { status, headers });

async function ordersFor(payload: Payload, email: string): Promise<SourceOrder[]> {
  const client = (payload.db as unknown as SQLiteAdapter).client;
  const ids = await client.execute({
    sql: "SELECT id FROM orders WHERE lower(trim(customer_email))=? AND coalesce(personal_data_erased, 0)=0 ORDER BY id",
    args: [email],
  });
  const orders: SourceOrder[] = [];
  for (const row of ids.rows) {
    const order = await payload.findByID({ collection: "orders", id: Number(row.id), depth: 0 });
    orders.push(order as unknown as SourceOrder);
  }
  return orders;
}

async function cartsFor(payload: Payload, email: string) {
  const carts = [];
  let page = 1;
  while (true) {
    const result = await payload.find({ collection: "saved-carts", where: { customerEmail: { equals: email } }, page, limit: 100, depth: 0 });
    carts.push(...result.docs);
    if (!result.hasNextPage) return carts;
    page++;
  }
}

/** Staff must verify the requester's identity and legal retention status OUTSIDE
 * this endpoint. An admin-only cookie plus custom header and explicit confirm
 * gate the action; no email appears in a URL, query string or server log. */
export async function POST(request: Request) {
  if (request.headers.get("x-crm-admin-action") !== "privacy") return respond({ ok: false }, 403);
  if (!matchesOrigin(request, false)) return respond({ ok: false }, 403);
  let body: unknown;
  try {
    if (Number(request.headers.get("content-length") ?? "0") > 4000) return respond({ ok: false }, 413);
    const raw = await request.text();
    if (raw.length > 4000) return respond({ ok: false }, 413);
    body = JSON.parse(raw);
  } catch { return respond({ ok: false }, 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return respond({ ok: false }, 400);
  const input = body as Record<string, unknown>;
  const email = typeof input.email === "string" ? normalizedEmail(input.email) : "";
  if (!EMAIL.test(email) || email.length > 255 || !["export", "erase"].includes(String(input.action))) return respond({ ok: false }, 400);
  try {
    const payload = await getPayload({ config });
    const authenticated = await payload.auth({ headers: request.headers });
    const user = authenticated.user;
    if (!user || typeof user !== "object" || !("role" in user) || user.role !== "admin") return respond({ ok: false }, 403);
    const [customer, orders, carts, erased] = await Promise.all([
      findCustomer(payload, email), ordersFor(payload, email), cartsFor(payload, email), isErased(payload, email),
    ]);
    if (input.action === "export") {
      const safeCarts = carts.map((cart) => ({
        id: cart.id, items: cart.items, status: cart.status, consentAt: cart.consentAt,
        consentVersion: cart.consentVersion, lastTouchedAt: cart.lastTouchedAt, expiresAt: cart.expiresAt,
      }));
      // Only Payload-controlled data is exported here. Third-party support
      // notes, historical emails, and private receipt bytes require a manual
      // provider and file review by the administrator (see docs/crm.md).
      return respond({ ok: true, customer, orders, savedCarts: safeCarts, erased,
        notice: "Review Twenty support records, Loops history and private receipt files separately." });
    }
    const mode = input.mode;
    if (mode !== "delete" && mode !== "anonymize") return respond({ ok: false, message: "Choose deletion or retention-safe anonymization." }, 400);
    const localOnly = input.localOnly === true;
    if (input.confirm !== `erase:${email}:${mode}${localOnly ? ":local-only" : ""}`) return respond({ ok: false, message: "Explicit confirmation required." }, 400);
    if (process.env.CRM_ERASURE_WINDOW !== "true" || process.env.CRM_WORKER_AUTORUN === "true") {
      return respond({ ok: false, message: "Pause and drain all CRM runners, then enable the erasure window." }, 409);
    }
    if (localOnly && (process.env.TWENTY_API_KEY || process.env.LOOPS_API_KEY)) {
      return respond({ ok: false, message: "Local-only erasure is not allowed while a provider is configured." }, 409);
    }
    const twentyConfigured = Boolean(process.env.TWENTY_URL && process.env.TWENTY_API_KEY);
    if (!localOnly && !process.env.LOOPS_API_KEY) {
      return respond({ ok: false, message: "Configure Loops or explicitly confirm local-only erasure if it was never used." }, 503);
    }
    // Email-only mode never contacts Twenty. A partly configured integration
    // or even one attempted Twenty sync makes skipping its erasure unsafe.
    if (!localOnly && !twentyConfigured && (
      process.env.CRM_ENABLED === "true" || process.env.TWENTY_URL || process.env.TWENTY_API_KEY
      || await twentySyncAttempted(payload, customer ? Number(customer.id) : null, orders.map((order) => order.id))
    )) return respond({ ok: false, message: "Twenty may have been used; restore both provider credentials before erasure." }, 503);
    // Tombstone first: pending backfills and retries must not recreate data.
    await suppressErasedEmail(payload, email, mode);
    const client = (payload.db as unknown as SQLiteAdapter).client;
    const refs = [
      ...(customer ? [{ kinds: ["twenty-customer", "loops-contact"], id: Number(customer.id) }] : []),
      ...orders.map((order) => ({ kinds: ["twenty-order", "loops-order", "loops-receipt"], id: Number(order.id) })),
      ...carts.map((cart) => ({ kinds: ["loops-cart"], id: Number(cart.id) })),
    ];
    for (const ref of refs) {
      for (const kind of ref.kinds) await client.execute({
        sql: "UPDATE crm_events SET state='blocked', error_code='ERASED' WHERE kind=? AND reference_id=? AND state!='delivered'",
        args: [kind, ref.id],
      });
    }
    // A previous partial attempt can safely retry: source-ID lookups and a
    // missing Loops contact are no-ops. We never delete by a broad CRM filter.
    if (!localOnly) {
      if (twentyConfigured) {
        const twenty = new TwentyClient(process.env.TWENTY_URL!, process.env.TWENTY_API_KEY!);
        for (const order of orders) await twenty.eraseSourceOrder(order.id);
        if (customer) await twenty.eraseSourcePerson(Number(customer.id));
      }
      await new LoopsClient(process.env.LOOPS_API_KEY!).eraseContact(email);
    }
    for (const cart of carts) await payload.delete({ collection: "saved-carts", id: cart.id, overrideAccess: true });
    let sharedProofsNeedReview = 0;
    for (const order of orders) {
      const raw = await payload.findByID({ collection: "orders", id: order.id, depth: 0 });
      const proofId = typeof raw.paymentProof === "number" ? raw.paymentProof : null;
      if (mode === "delete") await payload.delete({ collection: "orders", id: order.id, overrideAccess: true });
      else await payload.update({
        collection: "orders", id: order.id, overrideAccess: true, context: { skipCrmHooks: true },
        data: {
          customer: null, customerEmail: `erased-${order.id}@example.invalid`, customerName: "Deleted customer",
          ...erasedCheckoutDelivery, notes: "", paymentProof: null,
          marketingConsent: false, consentCapturedAt: null, consentVersion: null, personalDataErased: true,
        },
      });
      if (proofId) {
        const others = await payload.count({ collection: "orders", where: { paymentProof: { equals: proofId } } });
        if (others.totalDocs === 0) await payload.delete({ collection: "payment-proofs", id: proofId, overrideAccess: true });
        else sharedProofsNeedReview++;
      }
    }
    if (customer) await payload.delete({ collection: "customers", id: customer.id, overrideAccess: true });
    return respond({ ok: true, mode, customerDeleted: Boolean(customer), ordersProcessed: orders.length,
      savedCartsDeleted: carts.length, sharedProofsNeedReview, localOnly,
      twentySkipped: !localOnly && !twentyConfigured,
      notice: "Review Loops sending history, shared proofs, external manual records and retained backups under your retention policy." });
  } catch {
    console.error("[crm] Privacy request incomplete; tombstone may remain. Admin must retry and audit providers/backups.");
    return respond({ ok: false, message: "Action incomplete. Retry after checking the CRM audit runbook." }, 503);
  }
}
