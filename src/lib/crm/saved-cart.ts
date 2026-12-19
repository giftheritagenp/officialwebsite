import type { Payload } from "payload";

import { normalizedEmail } from "./consent";
import { cartTokenHash, cartTokenId } from "./tokens";

export const CART_LIFETIME_DAYS = 14;
export const REMINDER_DELAY_HOURS = 24;

export function reminderIsDue(value: unknown, now = new Date()): boolean {
  if (!value || typeof value !== "object") return false;
  const cart = value as Record<string, unknown>;
  if (cart.status !== "active" || cart.reminderSentAt || typeof cart.reminderEligibleAt !== "string"
    || typeof cart.expiresAt !== "string" || typeof cart.lastTouchedAt !== "string") return false;
  const due = new Date(cart.reminderEligibleAt).getTime();
  return due <= now.getTime() && due >= now.getTime() - 72 * 3_600_000
    && new Date(cart.expiresAt) > now
    && new Date(cart.lastTouchedAt).getTime() <= now.getTime() - REMINDER_DELAY_HOURS * 3_600_000;
}

export async function findSavedCart(payload: Payload, token: unknown) {
  const id = cartTokenId(token);
  if (!id || typeof token !== "string") return null;
  const found = await payload.find({
    collection: "saved-carts", where: { id: { equals: id } }, limit: 1, depth: 0, overrideAccess: true,
  });
  const cart = found.docs[0];
  return cart?.tokenHash === cartTokenHash(token) ? cart : null;
}

/** A placed order suppresses a pending cart reminder, even if the worker is
 * temporarily offline. An email-level guard in the worker also covers orders
 * made on another device without the original cart token. */
export async function completeSavedCart(payload: Payload, token: unknown, email: string): Promise<void> {
  const cart = await findSavedCart(payload, token);
  if (cart?.status === "active" && normalizedEmail(cart.customerEmail) === normalizedEmail(email)) {
    await payload.update({ collection: "saved-carts", id: cart.id, data: { status: "completed" }, overrideAccess: true });
  }
}
