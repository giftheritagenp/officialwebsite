import type { Payload, PayloadRequest } from "payload";

import { fullCrmEnabled, orderConfirmationEnabled } from "./settings";

export type CrmEventKind =
  | "twenty-customer"
  | "twenty-order"
  | "loops-contact"
  | "loops-receipt"
  | "loops-order"
  | "loops-cart";

type QueueEvent = {
  kind: CrmEventKind;
  referenceId: number;
  eventKey: string;
  nextAttemptAt?: string;
  req?: PayloadRequest;
};

/** Never send provider requests from a hook or checkout. Only a small Payload
 * outbox insert; a dedicated runner does HTTP later. The source document is
 * already persisted, so a failed insert must not undo a customer's purchase.
 * `crm:backfill` repairs Twenty inserts only; never replay an old email. */
export async function queueCrmEvent(payload: Payload, event: QueueEvent): Promise<void> {
  try {
    await payload.create({
      collection: "crm-events",
      overrideAccess: true,
      ...(event.req ? { req: event.req } : {}),
      data: {
        eventKey: event.eventKey,
        kind: event.kind,
        referenceId: event.referenceId,
        state: "pending",
        nextAttemptAt: event.nextAttemptAt ?? new Date().toISOString(),
        attempts: 0,
      },
    });
  } catch {
    // Unique-key collisions are expected on retries/backfills. Do not log PII,
    // error bodies, or provider credentials when storage is actually down.
    try {
      const existing = await payload.find({
        collection: "crm-events", where: { eventKey: { equals: event.eventKey } },
        limit: 1, depth: 0, overrideAccess: true,
        ...(event.req ? { req: event.req } : {}),
      });
      if (existing.docs.length) return;
    } catch { /* the reconciler can retry after the database recovers */ }
    const remedy = event.kind.startsWith("twenty-") ? "run crm:backfill after recovery"
      : "review email delivery manually; historical emails are not backfilled";
    console.error(`[crm] Failed to queue ${event.kind}; ${remedy}.`);
  }
}

export async function enqueueOrder(payload: Payload, order: { id: number | string; updatedAt: string; marketingConsent?: boolean | null }, isNew: boolean, req?: PayloadRequest): Promise<void> {
  const id = Number(order.id);
  if (!Number.isSafeInteger(id)) return;
  await queueCrmEvent(payload, { kind: "twenty-order", referenceId: id, eventKey: `twenty:order:${id}:${order.updatedAt}`, req });
  // Email-only mode can confirm a new order without activating Twenty or
  // marketing. Never backfill old receipts when either switch is turned on.
  if (isNew && orderConfirmationEnabled() && process.env.LOOPS_ORDER_RECEIPT_ID) {
    await queueCrmEvent(payload, { kind: "loops-receipt", referenceId: id, eventKey: `loops:receipt:${id}`, req });
  }
  if (!fullCrmEnabled()) return;
  if (isNew && order.marketingConsent === true && process.env.LOOPS_ORDER_EVENT_NAME) {
    await queueCrmEvent(payload, { kind: "loops-order", referenceId: id, eventKey: `loops:order:${id}`, req });
  }
}

export async function enqueueCustomer(payload: Payload, customer: { id: number | string; updatedAt: string; marketingStatus?: string | null }, req?: PayloadRequest): Promise<void> {
  const id = Number(customer.id);
  if (!Number.isSafeInteger(id)) return;
  await queueCrmEvent(payload, { kind: "twenty-customer", referenceId: id, eventKey: `twenty:customer:${id}:${customer.updatedAt}`, req });
  if (fullCrmEnabled() && req?.context?.skipLoopsContact !== true
    && customer.marketingStatus && customer.marketingStatus !== "unknown") {
    await queueCrmEvent(payload, { kind: "loops-contact", referenceId: id, eventKey: `loops:contact:${id}:${customer.updatedAt}`, req });
  }
}
