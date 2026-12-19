import type { Payload } from "payload";

import { countsTowardsRevenue, nextMarketingStatus, normalizedEmail, type MarketingStatus } from "./consent";
import { customerJourney } from "./journey";
import { enqueueCustomer } from "./outbox";
import { isErased } from "./privacy";
import type { CustomerSnapshot, OrderSnapshot } from "./providers";

export type SourceOrder = {
  id: number;
  orderNumber: string;
  customerEmail: string;
  customerName: string;
  marketingConsent?: boolean | null;
  consentCapturedAt?: string | null;
  status?: string | null;
  total: number;
  createdAt: string;
  personalDataErased?: boolean | null;
};

function statusOf(value: string | null | undefined): MarketingStatus {
  if (value === "granted" || value === "unsubscribed" || value === "bounced" || value === "suppressed") return value;
  return "unknown";
}

export function customerSnapshot(value: unknown): CustomerSnapshot {
  if (!value || typeof value !== "object") throw new Error("Customer record is missing.");
  const customer = value as Record<string, unknown>;
  const id = Number(customer.id);
  if (!Number.isSafeInteger(id) || typeof customer.email !== "string") throw new Error("Customer record is malformed.");
  return {
    id, email: normalizedEmail(customer.email),
    fullName: typeof customer.fullName === "string" ? customer.fullName : "",
    marketingStatus: statusOf(typeof customer.marketingStatus === "string" ? customer.marketingStatus : null),
    firstOrderAt: typeof customer.firstOrderAt === "string" ? customer.firstOrderAt : null,
    lastOrderAt: typeof customer.lastOrderAt === "string" ? customer.lastOrderAt : null,
    eligibleOrderCount: typeof customer.eligibleOrderCount === "number" ? customer.eligibleOrderCount : 0,
    lifetimeValueNpr: typeof customer.lifetimeValueNpr === "number" ? customer.lifetimeValueNpr : 0,
    journeySegment: customer.journeySegment === "acquisition" || customer.journeySegment === "retention"
      ? customer.journeySegment : null,
    journeyOrderCount: typeof customer.journeyOrderCount === "number" ? customer.journeyOrderCount : 0,
  };
}

export function orderSnapshot(order: SourceOrder, customerId: number): OrderSnapshot {
  return {
    id: Number(order.id), orderNumber: order.orderNumber, status: order.status ?? "pending",
    total: order.total, placedAt: order.createdAt, customerId, customerEmail: normalizedEmail(order.customerEmail),
  };
}

export async function findCustomer(payload: Payload, email: string) {
  const result = await payload.find({
    collection: "customers", where: { email: { equals: normalizedEmail(email) } },
    limit: 1, depth: 0, overrideAccess: true,
  });
  return result.docs[0] ?? null;
}

export async function findOrdersByEmail(payload: Payload, email: string): Promise<SourceOrder[]> {
  const orders: SourceOrder[] = [];
  let page = 1;
  while (true) {
    const result = await payload.find({
      collection: "orders", where: { customerEmail: { equals: normalizedEmail(email) } },
      sort: "createdAt", page, limit: 100, depth: 0, overrideAccess: true,
    });
    orders.push(...result.docs.map((doc) => doc as unknown as SourceOrder));
    if (!result.hasNextPage) break;
    page++;
  }
  return orders;
}

/** Rebuilds aggregates from Payload Orders on every change; no incremental
 * counter drift from replays, cancellations or status edits. */
export async function reconcileCustomer(payload: Payload, email: string, cartOptInAt?: string) {
  const normalized = normalizedEmail(email);
  if (await isErased(payload, normalized)) return null;
  const orders = (await findOrdersByEmail(payload, normalized)).filter((order) => !order.personalDataErased);
  const existing = await findCustomer(payload, normalized);
  if (!orders.length && !existing && !cartOptInAt) return null;
  const last = orders.at(-1);
  const optedOrder = orders.find((order) => order.marketingConsent === true && order.consentCapturedAt);
  const consentAt = existing?.marketingConsentAt ?? optedOrder?.consentCapturedAt ?? cartOptInAt;
  const status = nextMarketingStatus(statusOf(existing?.marketingStatus), Boolean(optedOrder || cartOptInAt));
  const eligible = orders.filter((order) => countsTowardsRevenue(order.status));
  const journey = customerJourney(orders);
  const data = {
    email: normalized,
    fullName: last?.customerName ?? existing?.fullName ?? "",
    marketingStatus: status,
    marketingConsentAt: consentAt ?? null,
    marketingConsentSource: existing?.marketingConsentSource ?? (optedOrder ? "checkout" : cartOptInAt ? "saved-cart" : null),
    firstOrderAt: orders[0]?.createdAt ?? null,
    lastOrderAt: last?.createdAt ?? null,
    eligibleOrderCount: eligible.length,
    lifetimeValueNpr: eligible.reduce((sum, order) => sum + order.total, 0),
    ...journey,
  };
  if (!existing) {
    try {
      return await payload.create({ collection: "customers", data, overrideAccess: true,
        context: { crmJourneyReconcile: true } });
    } catch {
      // Another worker may have created the unique email concurrently.
      const raced = await findCustomer(payload, normalized);
      if (!raced) throw new Error("Customer reconciliation could not create profile.");
      return raced;
    }
  }
  if (existing.fullName === data.fullName && existing.marketingStatus === data.marketingStatus
    && existing.marketingConsentAt === data.marketingConsentAt
    && existing.eligibleOrderCount === data.eligibleOrderCount
    && existing.lifetimeValueNpr === data.lifetimeValueNpr
    && existing.journeySegment === data.journeySegment
    && existing.journeyOrderCount === data.journeyOrderCount
    && existing.marketingConsentSource === data.marketingConsentSource
    && existing.firstOrderAt === data.firstOrderAt && existing.lastOrderAt === data.lastOrderAt) return existing;
  // Moving between CRM funnels must never trigger a Loops contact update (or
  // an account-level "contact updated" marketing workflow). Still sync real
  // changes to the contact's consent or name as before.
  const contactChanged = existing.fullName !== data.fullName
    || existing.marketingStatus !== data.marketingStatus
    || existing.marketingConsentAt !== data.marketingConsentAt
    || existing.marketingConsentSource !== data.marketingConsentSource;
  return payload.update({ collection: "customers", id: existing.id, data, overrideAccess: true,
    context: { crmJourneyReconcile: true, skipLoopsContact: !contactChanged } });
}

/** Link historic guest orders without changing their public checkout behavior.
 * Skip its hook, which would otherwise enqueue a redundant second order job. */
export async function linkOrderToCustomer(payload: Payload, orderId: number, customerId: number): Promise<void> {
  const order = await payload.findByID({ collection: "orders", id: orderId, depth: 0 });
  if (order.customer === customerId) return;
  await payload.update({
    collection: "orders", id: orderId, data: { customer: customerId },
    context: { skipCrmHooks: true }, overrideAccess: true,
  });
}

/** If an order's current consent is revoked by a Loops webhook, do not
 * recreate a subscriber on the next customer/order sync. */
export async function setProviderOptOut(payload: Payload, email: string, nextStatus: "unsubscribed" | "bounced" | "suppressed", source = "loops-webhook") {
  const normalized = normalizedEmail(email);
  if (await isErased(payload, normalized)) return null;
  let existing = await findCustomer(payload, normalized);
  if (!existing) {
    existing = await payload.create({
      collection: "customers", overrideAccess: true,
      data: { email: normalized, marketingStatus: nextStatus, marketingConsentSource: source },
    });
  } else {
    // Loops may deliver contact.unsubscribed after the associated hard bounce
    // or spam report. Never downgrade a stronger suppression on a late event.
    const severity: Record<string, number> = { unsubscribed: 1, bounced: 2, suppressed: 3 };
    if ((severity[existing.marketingStatus] ?? 0) < severity[nextStatus]) {
      existing = await payload.update({
        collection: "customers", id: existing.id, overrideAccess: true,
        data: { marketingStatus: nextStatus, marketingConsentSource: source },
      });
    }
  }
  const carts = await payload.find({
    collection: "saved-carts", where: { and: [
      { customerEmail: { equals: normalized } }, { status: { equals: "active" } },
    ] }, limit: 100, depth: 0,
  });
  for (const cart of carts.docs) {
    await payload.update({ collection: "saved-carts", id: cart.id, data: { status: "revoked" }, overrideAccess: true });
  }
  return existing;
}

/** Used by a backfill after a missed hook / worker outage. */
export async function queueLatestCustomer(payload: Payload, email: string): Promise<void> {
  const customer = await reconcileCustomer(payload, email);
  if (customer && typeof customer.updatedAt === "string") await enqueueCustomer(payload, {
    id: customer.id, updatedAt: customer.updatedAt,
    marketingStatus: typeof customer.marketingStatus === "string" ? customer.marketingStatus : null,
  });
}
