import type { SQLiteAdapter } from "@payloadcms/db-sqlite";
import type { Payload } from "payload";

import { findCustomer, findOrdersByEmail, linkOrderToCustomer, orderSnapshot, reconcileCustomer, setProviderOptOut, customerSnapshot, type SourceOrder } from "./identity";
import { hasValidLoopsSigningSecret } from "./loops-webhook";
import { orderReceiptVariables } from "./order-confirmation";
import { LoopsClient, ProviderFailure, TwentyClient } from "./providers";
import { isErased } from "./privacy";
import { fullCrmEnabled, orderConfirmationEnabled } from "./settings";
import { reminderIsDue } from "./saved-cart";
import { cartToken, cartTokenHash } from "./tokens";

const MAX_EVENTS_PER_RUN = 12; // <= ~80 Twenty requests per minute, below default 100/min
const MAX_ATTEMPTS = 12;
const STALE_LEASE_MS = 20 * 60_000;

function twenty(): TwentyClient {
  if (!process.env.TWENTY_URL || !process.env.TWENTY_API_KEY) throw new ProviderFailure("twenty", "NOT_CONFIGURED");
  return new TwentyClient(process.env.TWENTY_URL, process.env.TWENTY_API_KEY);
}
function loops(): LoopsClient {
  // Do not enroll or message anyone until incoming opt-outs can be verified.
  if (!process.env.LOOPS_API_KEY || !hasValidLoopsSigningSecret(process.env.LOOPS_SIGNING_SECRET)) {
    throw new ProviderFailure("loops", "NOT_CONFIGURED");
  }
  return new LoopsClient(process.env.LOOPS_API_KEY);
}

async function orderById(payload: Payload, id: number): Promise<SourceOrder | null> {
  const found = await payload.find({
    collection: "orders", where: { id: { equals: id } }, limit: 1, depth: 0, overrideAccess: true,
  });
  return (found.docs[0] as unknown as SourceOrder) ?? null;
}

async function handleEvent(payload: Payload, event: { kind: string; referenceId: number; eventKey: string }): Promise<void> {
  if (event.kind === "twenty-customer") {
    const found = await payload.find({ collection: "customers", where: { id: { equals: event.referenceId } }, limit: 1, depth: 0 });
    if (found.docs[0] && typeof found.docs[0].email === "string" && !(await isErased(payload, found.docs[0].email))) {
      await twenty().upsertPerson(customerSnapshot(found.docs[0]));
    }
    return;
  }
  if (event.kind === "twenty-order") {
    const order = await orderById(payload, event.referenceId);
    if (!order || order.personalDataErased || await isErased(payload, order.customerEmail)) return;
    const customer = await reconcileCustomer(payload, order.customerEmail);
    if (!customer) throw new Error("Order has no customer profile.");
    await linkOrderToCustomer(payload, order.id, Number(customer.id));
    const api = twenty();
    const personId = await api.upsertPerson(customerSnapshot(customer));
    await api.upsertOrder(orderSnapshot(order, Number(customer.id)), personId);
    return;
  }
  if (event.kind === "loops-contact") {
    const found = await payload.find({ collection: "customers", where: { id: { equals: event.referenceId } }, limit: 1, depth: 0 });
    if (!found.docs[0] || typeof found.docs[0].email !== "string" || await isErased(payload, found.docs[0].email)) return;
    const customer = customerSnapshot(found.docs[0]);
    const synced = await loops().syncContact(customer);
    if (customer.marketingStatus === "granted" && !synced) {
      await setProviderOptOut(payload, customer.email, "unsubscribed");
    }
    return;
  }
  if (event.kind === "loops-receipt") {
    const order = await orderById(payload, event.referenceId);
    if (!order || order.personalDataErased || order.status === "cancelled"
      || await isErased(payload, order.customerEmail)) return;
    // After a day-long outage the first estimated delivery date may already
    // have passed. Flag stale confirmations for staff instead of claiming an
    // imminent arrival; never backfill historical transactional emails.
    const placedAt = new Date(order.createdAt).getTime();
    if (!Number.isFinite(placedAt)) throw new ProviderFailure("loops", "BAD_RECEIPT_DATA");
    if (Date.now() - placedAt > 24 * 3_600_000) throw new ProviderFailure("loops", "RECEIPT_TOO_LATE");
    const customer = await findCustomer(payload, order.customerEmail);
    // An unsubscribe only affects marketing; a hard bounce/spam suppression
    // means even a transactional message should not be retried to that address.
    if (customer?.marketingStatus === "bounced" || customer?.marketingStatus === "suppressed") return;
    const transactionalId = process.env.LOOPS_ORDER_RECEIPT_ID;
    if (!transactionalId) throw new ProviderFailure("loops", "NO_RECEIPT_TEMPLATE");
    await loops().sendReceipt(order.customerEmail, transactionalId,
      orderReceiptVariables(order), event.eventKey);
    return;
  }
  if (event.kind === "loops-order") {
    const order = await orderById(payload, event.referenceId);
    if (!order || order.personalDataErased || await isErased(payload, order.customerEmail)
      || order.marketingConsent !== true || order.status === "cancelled") return;
    const customer = await reconcileCustomer(payload, order.customerEmail);
    if (!customer || customer.marketingStatus !== "granted") return;
    const eventName = process.env.LOOPS_ORDER_EVENT_NAME;
    if (!eventName) throw new ProviderFailure("loops", "NO_ORDER_EVENT");
    const synced = await loops().syncContact(customerSnapshot(customer));
    if (!synced) { await setProviderOptOut(payload, customer.email, "unsubscribed"); return; }
    await loops().sendEvent(customer.email, eventName, {
      orderNumber: order.orderNumber, totalNpr: order.total,
    }, event.eventKey);
    return;
  }
  if (event.kind === "loops-cart") {
    if (process.env.CRM_CART_RECOVERY_ENABLED !== "true") return;
    const found = await payload.find({ collection: "saved-carts", where: { id: { equals: event.referenceId } }, limit: 1, depth: 0 });
    const cart = found.docs[0];
    if (!cart || event.eventKey !== `loops:cart:${cart.id}:${cart.revision}` || !reminderIsDue(cart)
      || typeof cart.customerEmail !== "string" || await isErased(payload, cart.customerEmail)) return;
    const customer = await findCustomer(payload, cart.customerEmail);
    if (!customer || customer.marketingStatus !== "granted") return;
    // A different device can place an order without the cart token. Suppress a
    // reminder after any order for this email since the cart was last touched.
    const orders = await findOrdersByEmail(payload, cart.customerEmail);
    if (orders.some((order) => new Date(order.createdAt) >= new Date(cart.lastTouchedAt))) {
      await payload.update({ collection: "saved-carts", id: cart.id, data: { status: "completed" } });
      return;
    }
    const lastReminder = await payload.find({
      collection: "saved-carts", where: { and: [
        { customerEmail: { equals: cart.customerEmail } },
        { reminderSentAt: { greater_than: new Date(Date.now() - 7 * 86_400_000).toISOString() } },
      ] }, limit: 1, depth: 0,
    });
    if (lastReminder.docs.length) return;
    const origin = process.env.NEXT_PUBLIC_SITE_URL;
    const eventName = process.env.LOOPS_CART_EVENT_NAME;
    if (!origin || !eventName) throw new ProviderFailure("loops", "NO_CART_WORKFLOW");
    let url: URL;
    try { url = new URL("/bag", origin); }
    catch { throw new ProviderFailure("loops", "BAD_RESTORE_ORIGIN"); }
    if (url.protocol !== "https:" && !(url.protocol === "http:"
      && ["localhost", "127.0.0.1"].includes(url.hostname))) {
      throw new ProviderFailure("loops", "BAD_RESTORE_ORIGIN");
    }
    const token = cartToken(Number(cart.id));
    if (cart.tokenHash !== cartTokenHash(token)) return; // orphaned or revoked capability
    url.hash = `bag=${encodeURIComponent(token)}`; // fragment never appears in HTTP GET logs
    const api = loops();
    const synced = await api.syncContact(customerSnapshot(customer));
    if (!synced) { await setProviderOptOut(payload, customer.email, "unsubscribed"); return; }
    // Recheck immediately before triggering the immediate-send Loops workflow.
    const current = await payload.find({ collection: "saved-carts", where: { id: { equals: cart.id } }, limit: 1 });
    if (!current.docs[0] || !reminderIsDue(current.docs[0]) || current.docs[0].revision !== cart.revision) return;
    await api.sendEvent(customer.email, eventName, { restoreUrl: url.toString() }, event.eventKey);
    await payload.update({ collection: "saved-carts", id: cart.id, data: { reminderSentAt: new Date().toISOString() } });
    return;
  }
  throw new Error("Unsupported CRM event kind.");
}

function retryPlan(attempts: number, error: unknown): { state: "pending" | "blocked"; nextAttemptAt: string; errorCode: string } {
  const code = error instanceof ProviderFailure ? error.code : "LOCAL_ERROR";
  const nonRetryable = ["NOT_CONFIGURED", "NO_KEY", "NO_RECEIPT_TEMPLATE", "BAD_RECEIPT_DATA", "RECEIPT_TOO_LATE", "NO_ORDER_EVENT", "NO_CART_WORKFLOW", "BAD_RESTORE_ORIGIN", "BAD_RESPONSE", "DUPLICATE_SOURCE_ID", "REJECTED", "HTTPS_REQUIRED"].includes(code)
    || /^HTTP_40[0134]$/.test(code);
  const state = attempts >= MAX_ATTEMPTS || nonRetryable ? "blocked" : "pending";
  const backoff = Math.min(6 * 3_600_000, 30_000 * 2 ** Math.min(attempts, 9));
  const delay = error instanceof ProviderFailure ? Math.max(backoff, error.retryAfterMs) : backoff;
  return { state, nextAttemptAt: new Date(Date.now() + delay).toISOString(), errorCode: code.slice(0, 80) };
}

/** One job handles at most 12 rows; atomic SQLite claims prevent duplicate
 * processing across multiple Payload runners. Claims after crashes are reset
 * after 20 min; the external effects remain at-least-once (see docs). */
export async function dispatchCrmEvents(payload: Payload): Promise<number> {
  if (!orderConfirmationEnabled() || process.env.CRM_ERASURE_WINDOW === "true") return 0;
  const receiptsOnly = !fullCrmEnabled();
  const client = (payload.db as unknown as SQLiteAdapter).client;
  const now = new Date().toISOString();
  await client.execute({
    sql: `UPDATE crm_events SET state='pending', processing_at=NULL WHERE state='processing'
      AND processing_at < ? ${receiptsOnly ? "AND kind='loops-receipt'" : ""}`,
    args: [new Date(Date.now() - STALE_LEASE_MS).toISOString()],
  });
  const due = await payload.find({
    collection: "crm-events", where: { and: [
      { state: { equals: "pending" } }, { nextAttemptAt: { less_than_equal: now } },
      ...(receiptsOnly ? [{ kind: { equals: "loops-receipt" as const } }] : []),
    ] }, limit: MAX_EVENTS_PER_RUN, sort: "nextAttemptAt", depth: 0, overrideAccess: true,
  });
  let count = 0;
  for (const candidate of due.docs) {
    const claimed = await client.execute({
      sql: "UPDATE crm_events SET state='processing', attempts=attempts+1, processing_at=?, updated_at=? WHERE id=? AND state='pending' AND next_attempt_at<=? RETURNING id",
      args: [new Date().toISOString(), new Date().toISOString(), candidate.id, new Date().toISOString()],
    });
    if (!claimed.rows.length) continue;
    const attempts = (candidate.attempts ?? 0) + 1;
    try {
      await handleEvent(payload, { kind: candidate.kind, referenceId: Number(candidate.referenceId), eventKey: candidate.eventKey });
      await payload.update({
        collection: "crm-events", id: candidate.id,
        data: { state: "delivered", processedAt: new Date().toISOString(), processingAt: null, errorCode: null },
        overrideAccess: true,
      });
    } catch (error) {
      const plan = retryPlan(attempts, error);
      console.error(`[crm] ${candidate.kind} delivery ${plan.state} (${plan.errorCode}); event ${candidate.id}.`);
      await payload.update({
        collection: "crm-events", id: candidate.id, data: { ...plan, processingAt: null }, overrideAccess: true,
      });
    }
    count++;
  }
  // Cart snapshots have a finite retention window, including completed and
  // revoked carts. The source order and customer consent are NOT purged here.
  const expired = await payload.find({
    collection: "saved-carts", where: { expiresAt: { less_than: new Date().toISOString() } },
    limit: 12, depth: 0, overrideAccess: true,
  });
  for (const cart of expired.docs) await payload.delete({ collection: "saved-carts", id: cart.id, overrideAccess: true });
  await client.execute({
    sql: "DELETE FROM crm_webhook_receipts WHERE processed_at IS NOT NULL AND received_at<?",
    args: [new Date(Date.now() - 30 * 86_400_000).toISOString()],
  });
  return count;
}
