import config from "@payload-config";
import { getPayload } from "payload";

export type DiscountResult = {
  ok: boolean;
  code: string;
  amount: number;
  label: string;
  message: string;
};

/**
 * Authoritative discount check. Runs on the server for both the bag preview and
 * the final order so a tampered client cannot invent a code or an amount.
 */
export async function resolveDiscount(rawCode: string, subtotal: number): Promise<DiscountResult> {
  const code = rawCode.trim().toUpperCase();
  const fail = (message: string): DiscountResult => ({ ok: false, code, amount: 0, label: "", message });

  if (!code) return fail("Enter a code.");
  if (subtotal <= 0) return fail("Add something to your bag first.");

  try {
    const payload = await getPayload({ config });
    const found = await payload.find({
      collection: "discounts",
      where: { code: { equals: code } },
      limit: 1,
    });
    const discount = found.docs[0];
    if (!discount) return fail("That code is not recognised.");
    if (!discount.active) return fail("That code is no longer active.");
    if (discount.expiresAt && new Date(discount.expiresAt).getTime() < Date.now()) {
      return fail("That code has expired.");
    }
    if (discount.usageLimit && (discount.usageCount ?? 0) >= discount.usageLimit) {
      return fail("That code has been fully redeemed.");
    }
    if (discount.minOrder && subtotal < discount.minOrder) {
      return fail(`Spend Rs ${discount.minOrder.toLocaleString("en-IN")} to use this code.`);
    }

    const amount =
      discount.type === "percentage"
        ? Math.round((subtotal * discount.value) / 100)
        : Math.min(discount.value, subtotal);

    return {
      ok: true,
      code,
      amount,
      label: discount.type === "percentage" ? `${discount.value}% off` : `Rs ${discount.value} off`,
      message: `${discount.code} applied — you saved Rs ${amount.toLocaleString("en-IN")}.`,
    };
  } catch {
    return fail("Discounts are unavailable right now.");
  }
}
