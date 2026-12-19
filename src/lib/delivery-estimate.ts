/** Storefront delivery estimate: the first and second calendar days after
 * the order date in Nepal, not 24/48 hours after a UTC timestamp. This is a
 * date range, not a dispatch or payment guarantee. */
const nepalDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kathmandu", day: "2-digit", month: "2-digit", year: "numeric",
});
const dateLabel = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC", day: "numeric", month: "long", year: "numeric",
});

export function deliveryDates(createdAt: string): { ordered: string; from: string; to: string } {
  const instant = new Date(createdAt);
  if (Number.isNaN(instant.getTime())) throw new RangeError("Invalid order date.");
  const parts = Object.fromEntries(nepalDate.formatToParts(instant).map(({ type, value }) => [type, value]));
  const [year, month, day] = [Number(parts.year), Number(parts.month), Number(parts.day)];
  const dayAtUtc = (offset: number) => new Date(Date.UTC(year, month - 1, day + offset));
  return {
    ordered: dateLabel.format(dayAtUtc(0)),
    from: dateLabel.format(dayAtUtc(1)),
    to: dateLabel.format(dayAtUtc(2)),
  };
}
