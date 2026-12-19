/** Consent belongs to Payload, never inferred from placing an order. */
export const CONSENT_VERSION = "checkout-2026-12-18";

export type MarketingStatus = "unknown" | "granted" | "unsubscribed" | "bounced" | "suppressed";

export function normalizedEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** Only a new affirmative choice can grant consent; an opt-out is sticky.
 * Provider unsubscribes/bounces may only be lifted by a verified, separately
 * recorded re-consent process (not by a subsequent checkout checkbox). */
export function nextMarketingStatus(current: MarketingStatus, optedIn: boolean): MarketingStatus {
  if (current === "unsubscribed" || current === "bounced" || current === "suppressed") return current;
  return optedIn ? "granted" : current;
}

/** Revenue/CLV excludes unverified/pending and cancelled orders. NPR integer. */
export function countsTowardsRevenue(status: string | null | undefined): boolean {
  return status === "paid" || status === "packed" || status === "shipped" || status === "delivered";
}
