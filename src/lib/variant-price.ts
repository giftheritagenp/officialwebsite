import type { ProductVariant } from "@/data/site";

/**
 * The price charged for one unit of a chosen size.
 *
 * The CMS lets an editor price each variant individually. An empty, zero or
 * invalid variant price means "inherit the product's base price", which is how
 * every product behaved before variant pricing existed — so old records keep
 * their old totals.
 *
 * This one rule is shared by the storefront (product page, bag, checkout
 * summary) and by the checkout API, which re-resolves it on the server. The
 * browser's number is never trusted.
 */
export function variantUnitPrice(
  basePrice: number,
  variants: ProductVariant[] | null | undefined,
  size: string | null | undefined,
): number {
  const base = Number.isFinite(basePrice) && basePrice > 0 ? basePrice : 0;
  const wanted = (size ?? "").trim();
  if (!wanted || !variants?.length) return base;
  const match = variants.find((variant) => variant.name === wanted) ??
    variants.find((variant) => variant.name.toLowerCase() === wanted.toLowerCase());
  const price = match?.price;
  return typeof price === "number" && Number.isFinite(price) && price > 0 ? price : base;
}

/** Every price a product can actually be bought for, cheapest first. */
function chargeablePrices(basePrice: number, variants: ProductVariant[] | null | undefined): number[] {
  return [
    Number.isFinite(basePrice) && basePrice > 0 ? basePrice : 0,
    ...(variants ?? [])
      .map((variant) => variant.price)
      .filter((price): price is number => typeof price === "number" && Number.isFinite(price) && price > 0),
  ].filter((price) => price > 0).sort((a, b) => a - b);
}

/** The lowest price a product can be bought for: its base price, or a cheaper
 * variant. Used for the schema.org headline offer, so the markup and the
 * visible price never disagree. */
export function lowestUnitPrice(
  basePrice: number,
  variants: ProductVariant[] | null | undefined,
): number {
  return chargeablePrices(basePrice, variants)[0] ?? 0;
}

/** The cheapest and dearest chargeable price. When they differ the product page
 * reads "From Rs …" instead of a single fixed amount. */
export function unitPriceRange(
  basePrice: number,
  variants: ProductVariant[] | null | undefined,
): { lowest: number; highest: number } {
  const prices = chargeablePrices(basePrice, variants);
  return { lowest: prices[0] ?? 0, highest: prices.at(-1) ?? 0 };
}

/** Whether any variant carries its own price, i.e. the storefront has to show
 * a live per-size price instead of a single fixed one. */
export function hasVariantPricing(variants: ProductVariant[] | null | undefined): boolean {
  return Boolean(variants?.some(
    (variant) => typeof variant.price === "number" && Number.isFinite(variant.price) && variant.price > 0,
  ));
}
