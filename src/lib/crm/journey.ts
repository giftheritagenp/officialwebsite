/** Purchase-journey segments are about accepted orders, NOT payment or
 * recognized revenue. A checkout with several items is one order. Cancelling
 * or erasing an order removes it from the current count on reconciliation. */
export type JourneySegment = "acquisition" | "retention";

type JourneyOrder = { id: number | string; status?: string | null; personalDataErased?: boolean | null };

export function customerJourney(orders: readonly JourneyOrder[]): {
  journeySegment: JourneySegment | null;
  journeyOrderCount: number;
} {
  const journeyOrderCount = new Set(orders.filter((order) =>
    !order.personalDataErased && order.status !== "cancelled")
    .map((order) => String(order.id))).size;
  return {
    journeySegment: journeyOrderCount === 0 ? null
      : journeyOrderCount < 3 ? "acquisition" : "retention",
    journeyOrderCount,
  };
}

export function journeyLabel(segment: JourneySegment | null): string | null {
  return segment === "acquisition" ? "Acquisition Funnel"
    : segment === "retention" ? "Retention Funnel" : null;
}
