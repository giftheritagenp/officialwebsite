import { countsTowardsRevenue, type MarketingStatus } from "./consent";
import { journeyLabel, type JourneySegment } from "./journey";
import type { ReceiptVariables } from "./order-confirmation";

/** All provider credentials are held by server/worker code, never client code.
 * Remote errors deliberately omit response bodies, PII and Authorization. */
export class ProviderFailure extends Error {
  constructor(
    readonly provider: "twenty" | "loops",
    readonly code: string,
    readonly retryAfterMs = 0,
  ) {
    super(`${provider} ${code}`);
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function jsonRequest(
  provider: "twenty" | "loops",
  url: URL,
  key: string,
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  body?: Record<string, unknown>,
  idempotencyKey?: string,
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, {
      method, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: `Bearer ${key}`, "Content-Type": "application/json",
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new ProviderFailure(provider, "NETWORK");
  }
  let data: unknown = null;
  if (response.status !== 204) {
    try { data = await response.json(); } catch { throw new ProviderFailure(provider, `HTTP_${response.status}_INVALID_JSON`); }
  }
  // Loops returns 409 for a repeated idempotency key within 24 hours; it has
  // already queued the email. Do not treat unrelated conflicts as success.
  if (provider === "loops" && response.status === 409 && idempotencyKey && record(data)
      && typeof data.message === "string" && data.message.includes("already been processed")) return { success: true };
  if (!response.ok) {
    const retry = Number(response.headers.get("retry-after"));
    throw new ProviderFailure(provider, `HTTP_${response.status}`,
      Number.isFinite(retry) && retry > 0 ? Math.min(120_000, retry * 1000) : 0);
  }
  if (provider === "loops" && record(data) && data.success !== true) {
    throw new ProviderFailure(provider, "REJECTED");
  }
  return data;
}

function extractOne(data: unknown, legacyKey: string): Record<string, unknown> {
  const value = record(data) && record(data.data) ? data.data[legacyKey] ?? data.data : data;
  if (!record(value) || typeof value.id !== "string") throw new ProviderFailure("twenty", "BAD_RESPONSE");
  return value;
}

function extractList(data: unknown, plural: string): Record<string, unknown>[] {
  const value = record(data) && record(data.data) ? data.data[plural] : record(data) ? data.data : null;
  if (!Array.isArray(value) || !value.every(record)) throw new ProviderFailure("twenty", "BAD_RESPONSE");
  return value;
}

function firstAndLast(name: string): { firstName: string; lastName: string } {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return { firstName: words.shift() ?? "", lastName: words.join(" ") };
}

export type CustomerSnapshot = {
  id: number;
  email: string;
  fullName: string;
  marketingStatus: MarketingStatus;
  firstOrderAt?: string | null;
  lastOrderAt?: string | null;
  eligibleOrderCount: number;
  lifetimeValueNpr: number;
  journeySegment: JourneySegment | null;
  journeyOrderCount: number;
};
export type OrderSnapshot = {
  id: number;
  orderNumber: string;
  status: string;
  total: number;
  placedAt: string;
  customerId: number;
  customerEmail: string;
};

export class TwentyClient {
  private readonly base: URL;
  constructor(baseUrl: string, private readonly key: string) {
    this.base = new URL(baseUrl);
    if (this.base.protocol !== "https:" && !(this.base.protocol === "http:" && ["localhost", "127.0.0.1"].includes(this.base.hostname))) {
      throw new ProviderFailure("twenty", "HTTPS_REQUIRED");
    }
    if (!this.key) throw new ProviderFailure("twenty", "NO_KEY");
  }
  private url(path: string): URL { return new URL(`/rest/${path}`, this.base); }
  private async find(plural: string, field: string, value: string): Promise<Record<string, unknown> | null> {
    const url = this.url(plural);
    url.searchParams.set("filter", `${field}[eq]:${value}`);
    url.searchParams.set("limit", "2");
    const items = extractList(await jsonRequest("twenty", url, this.key, "GET"), plural);
    if (items.length > 1) throw new ProviderFailure("twenty", "DUPLICATE_SOURCE_ID");
    return items[0] ?? null;
  }
  async findPerson(sourceId: number): Promise<Record<string, unknown> | null> {
    return this.find("people", "ghnCustomerId", String(sourceId));
  }
  async findOrder(sourceId: number): Promise<Record<string, unknown> | null> {
    return this.find("giftOrders", "ghnOrderId", String(sourceId));
  }
  async upsertPerson(customer: CustomerSnapshot): Promise<string> {
    const data = {
      emails: { primaryEmail: customer.email },
      ...(customer.fullName ? { name: firstAndLast(customer.fullName) } : {}),
      ghnCustomerId: String(customer.id),
      ghnMarketingStatus: customer.marketingStatus,
      ghnFirstOrderAt: customer.firstOrderAt ?? null,
      ghnLastOrderAt: customer.lastOrderAt ?? null,
      ghnEligibleOrderCount: customer.eligibleOrderCount,
      ghnLifetimeValueNpr: customer.lifetimeValueNpr,
      ghnJourneySegment: journeyLabel(customer.journeySegment),
      ghnJourneyOrderCount: customer.journeyOrderCount,
    };
    const existing = await this.findPerson(customer.id);
    if (existing) {
      const updated = extractOne(await jsonRequest("twenty", this.url(`people/${encodeURIComponent(String(existing.id))}`), this.key, "PATCH", data), "updatePerson");
      return String(updated.id);
    }
    try {
      const created = extractOne(await jsonRequest("twenty", this.url("people"), this.key, "POST", data), "createPerson");
      return String(created.id);
    } catch (error) {
      // A concurrent/create-then-crash retry can hit the unique source ID.
      if (error instanceof ProviderFailure && error.code === "HTTP_409") {
        const raced = await this.findPerson(customer.id);
        if (raced) return String(raced.id);
      }
      throw error;
    }
  }
  async upsertOrder(order: OrderSnapshot, personId: string): Promise<string> {
    const data = {
      name: order.orderNumber,
      ghnOrderId: String(order.id),
      ghnOrderNumber: order.orderNumber,
      ghnStatus: order.status,
      ghnTotalNpr: order.total,
      ghnEligibleRevenueNpr: countsTowardsRevenue(order.status) ? order.total : 0,
      ghnPlacedAt: order.placedAt,
      ghnCurrencyCode: "NPR",
      ghnCustomerId: personId, // join column of ghnCustomer MANY_TO_ONE
    };
    const existing = await this.findOrder(order.id);
    if (existing) {
      const updated = extractOne(await jsonRequest("twenty", this.url(`giftOrders/${encodeURIComponent(String(existing.id))}`), this.key, "PATCH", data), "updateGiftOrder");
      return String(updated.id);
    }
    try {
      const created = extractOne(await jsonRequest("twenty", this.url("giftOrders"), this.key, "POST", data), "createGiftOrder");
      return String(created.id);
    } catch (error) {
      if (error instanceof ProviderFailure && error.code === "HTTP_409") {
        const raced = await this.findOrder(order.id);
        if (raced) return String(raced.id);
      }
      throw error;
    }
  }
  /** Single-record hard erase, not broad filter deletion. The source ID is
   * checked before deleting to avoid ever erasing a manually owned record. */
  async eraseSourceOrder(sourceId: number): Promise<void> {
    const order = await this.findOrder(sourceId);
    if (order && order.ghnOrderId === String(sourceId)) {
      await jsonRequest("twenty", this.url(`giftOrders/${encodeURIComponent(String(order.id))}`), this.key, "DELETE");
    }
  }
  async eraseSourcePerson(sourceId: number): Promise<void> {
    const person = await this.findPerson(sourceId);
    if (person && person.ghnCustomerId === String(sourceId)) {
      await jsonRequest("twenty", this.url(`people/${encodeURIComponent(String(person.id))}`), this.key, "DELETE");
    }
  }
}

export class LoopsClient {
  constructor(private readonly key: string, private readonly base = "https://app.loops.so/api/v1") {
    if (!key) throw new ProviderFailure("loops", "NO_KEY");
  }
  private url(path: string): URL { return new URL(`/api/v1/${path}`, this.base); }
  async find(email: string): Promise<{ subscribed: boolean } | null> {
    const url = this.url("contacts/find");
    url.searchParams.set("email", email);
    const data = await jsonRequest("loops", url, this.key, "GET");
    if (!Array.isArray(data)) throw new ProviderFailure("loops", "BAD_RESPONSE");
    if (data.length === 0) return null;
    if (data.length !== 1 || !record(data[0]) || typeof data[0].subscribed !== "boolean") throw new ProviderFailure("loops", "BAD_RESPONSE");
    return { subscribed: data[0].subscribed };
  }
  /** API-created contacts default to subscribed. Never call for a buyer who
   * did not consent; never pass `subscribed:true` to override a provider opt-out. */
  async syncContact(customer: CustomerSnapshot): Promise<boolean> {
    if (customer.marketingStatus === "unknown") return false;
    const found = await this.find(customer.email);
    if (customer.marketingStatus !== "granted") {
      if (found?.subscribed) await jsonRequest("loops", this.url("contacts/update"), this.key, "PUT", {
        email: customer.email, subscribed: false,
      });
      return false;
    }
    if (found?.subscribed === false) return false; // provider opt-out wins over stale Payload state
    const name = firstAndLast(customer.fullName);
    await jsonRequest("loops", this.url("contacts/update"), this.key, "PUT", {
      email: customer.email,
      userId: `ghn-${customer.id}`,
      firstName: name.firstName,
      lastName: name.lastName,
      // Intentionally omit subscribed. A NEW contact defaults to true;
      // an existing provider opt-out is never re-subscribed by this update.
    });
    return true;
  }
  async sendEvent(email: string, eventName: string, properties: Record<string, string | number>, key: string): Promise<void> {
    await jsonRequest("loops", this.url("events/send"), this.key, "POST",
      { email, eventName, eventProperties: properties }, key);
  }
  async sendReceipt(email: string, transactionalId: string, dataVariables: ReceiptVariables, key: string): Promise<void> {
    await jsonRequest("loops", this.url("transactional"), this.key, "POST",
      { email, transactionalId, addToAudience: false, dataVariables }, key);
  }
  async eraseContact(email: string): Promise<void> {
    // A missing contact is fine; Loops may have never held this buyer.
    if (await this.find(email)) await jsonRequest("loops", this.url("contacts/delete"), this.key, "POST", { email });
  }
}
