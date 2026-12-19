/** Provisioned in a separate Twenty workspace at twenty/v2.74.0. These
 * identifiers are stable API names, not labels; changing one requires a
 * coordinated data migration, never an automatic field recreation. */
export const ORDER_OBJECT = {
  nameSingular: "giftOrder",
  namePlural: "giftOrders",
  labelSingular: "Gift Order",
  labelPlural: "Gift Orders",
  description: "Gift Heritage Nepal order summary (Payload is the source of truth)",
  icon: "IconGift",
  isLabelSyncedWithName: false,
} as const;

export const PERSON_FIELDS = [
  { name: "ghnCustomerId", label: "Payload customer ID", type: "TEXT", isUnique: true },
  { name: "ghnMarketingStatus", label: "Marketing consent (Payload)", type: "TEXT" },
  { name: "ghnFirstOrderAt", label: "First order at", type: "DATE_TIME" },
  { name: "ghnLastOrderAt", label: "Last order at", type: "DATE_TIME" },
  { name: "ghnEligibleOrderCount", label: "Eligible order count", type: "NUMBER" },
  { name: "ghnLifetimeValueNpr", label: "Lifetime value NPR", type: "NUMBER" },
  { name: "ghnJourneySegment", label: "Customer funnel (Payload)", type: "TEXT" },
  { name: "ghnJourneyOrderCount", label: "Non-cancelled orders", type: "NUMBER" },
] as const;

export const ORDER_FIELDS = [
  { name: "ghnOrderId", label: "Payload order ID", type: "TEXT", isUnique: true },
  { name: "ghnOrderNumber", label: "Order number", type: "TEXT" },
  { name: "ghnStatus", label: "Order status", type: "TEXT" },
  { name: "ghnTotalNpr", label: "Total NPR", type: "NUMBER" },
  { name: "ghnEligibleRevenueNpr", label: "Eligible revenue NPR", type: "NUMBER" },
  { name: "ghnPlacedAt", label: "Placed at", type: "DATE_TIME" },
  { name: "ghnCurrencyCode", label: "Currency", type: "TEXT" },
] as const;

export const ORDER_RELATION = {
  name: "ghnCustomer",
  label: "Customer",
  type: "RELATION",
  relationType: "MANY_TO_ONE",
  targetFieldLabel: "Gift Orders",
  targetFieldIcon: "IconGift",
} as const;
