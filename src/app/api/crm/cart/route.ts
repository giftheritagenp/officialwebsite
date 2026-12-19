import { randomBytes } from "node:crypto";

import config from "@payload-config";
import { getPayload } from "payload";

import { getProduct } from "@/data/site";
import { CONSENT_VERSION, normalizedEmail } from "@/lib/crm/consent";
import { findCustomer, reconcileCustomer, setProviderOptOut } from "@/lib/crm/identity";
import { hasValidLoopsSigningSecret } from "@/lib/crm/loops-webhook";
import { queueCrmEvent } from "@/lib/crm/outbox";
import { isErased } from "@/lib/crm/privacy";
import { matchesOrigin } from "@/lib/crm/request-security";
import { CART_LIFETIME_DAYS, findSavedCart, REMINDER_DELAY_HOURS } from "@/lib/crm/saved-cart";
import { cartToken, cartTokenHash } from "@/lib/crm/tokens";
import { getCmsOnlyProduct } from "@/lib/grouped-catalogue";

export const runtime = "nodejs";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_BODY = 12_000;
const featureOn = () => process.env.CRM_ENABLED === "true" && process.env.CRM_CART_RECOVERY_ENABLED === "true"
  && (process.env.CRM_HMAC_SECRET?.length ?? 0) >= 32
  && Boolean(process.env.LOOPS_API_KEY && process.env.LOOPS_CART_EVENT_NAME)
  && hasValidLoopsSigningSecret(process.env.LOOPS_SIGNING_SECRET);

async function bodyOf(request: Request): Promise<Record<string, unknown> | null> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return null;
  if (Number(request.headers.get("content-length") ?? "0") > MAX_BODY) return null;
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) ? parsed as Record<string, unknown> : null;
  } catch { return null; }
}
function result(body: Record<string, unknown>, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** Public feature discovery only. Never returns contact or saved-cart data. */
export async function GET() {
  return result({ enabled: featureOn() });
}

export async function POST(request: Request) {
  if (!matchesOrigin(request)) return result({ ok: false }, 403);
  const body = await bodyOf(request);
  if (!body) return result({ ok: false, message: "Invalid bag request." }, 400);
  try {
    const payload = await getPayload({ config });
    if (body.action === "restore") {
      const cart = await findSavedCart(payload, body.token);
      if (!cart || cart.status !== "active" || new Date(cart.expiresAt) <= new Date()) {
        return result({ ok: false, message: "This saved bag has expired." }, 404);
      }
      // Never return the email or consent state to a capability-token holder.
      const storedItems: unknown = cart.items;
      if (!Array.isArray(storedItems)) return result({ ok: false }, 503);
      const lines = await Promise.all(storedItems.map(async (value: unknown) => {
        if (!value || typeof value !== "object") return null;
        const line = value as Record<string, unknown>;
        if (typeof line.slug !== "string" || typeof line.qty !== "number" || !Number.isInteger(line.qty)
          || line.qty < 1 || line.qty > 20) return null;
        const slug = line.slug;
        const product = getProduct(slug) ?? (await getCmsOnlyProduct(slug))?.product;
        return product ? { slug, size: typeof line.size === "string" ? line.size : "", qty: line.qty, product } : null;
      }));
      return result({ ok: true, lines: lines.filter((line) => line !== null) });
    }
    if (body.action !== "save" || !featureOn()) return result({ ok: false, message: "Bag recovery is unavailable." }, 503);
    const existing = body.token ? await findSavedCart(payload, body.token) : null;
    if (body.token && !existing) return result({ ok: false, message: "The bag link has expired." }, 404);
    const email = typeof body.email === "string" ? normalizedEmail(body.email) : existing?.customerEmail ?? "";
    if (email.length > 255 || !EMAIL.test(email) || body.consent !== true || !Array.isArray(body.items)
      || body.items.length < 1 || body.items.length > 12) return result({ ok: false, message: "Check your email and bag." }, 400);
    const items: { slug: string; size: string; qty: number }[] = [];
    const seen = new Set<string>();
    for (const line of body.items) {
      if (!line || typeof line !== "object" || Array.isArray(line)) return result({ ok: false }, 400);
      const item = line as Record<string, unknown>;
      const slug = item.slug;
      const size = item.size ?? "";
      const qty = item.qty;
      if (typeof slug !== "string" || !/^[a-z0-9-]{1,100}$/.test(slug)
        || typeof size !== "string" || size.length > 80 || typeof qty !== "number"
        || !Number.isInteger(qty) || qty < 1 || qty > 20 || seen.has(`${slug}\0${size}`)) {
        return result({ ok: false, message: "Check the items in your bag." }, 400);
      }
      if (!getProduct(slug) && !(await getCmsOnlyProduct(slug))) return result({ ok: false, message: "An item is unavailable." }, 400);
      seen.add(`${slug}\0${size}`);
      items.push({ slug, size, qty });
    }
    const customer = await findCustomer(payload, email);
    if (await isErased(payload, email) || (customer && customer.marketingStatus !== "granted" && customer.marketingStatus !== "unknown")) {
      return result({ ok: false, message: "We cannot save this bag right now." }, 403);
    }
    if (existing && (existing.status !== "active" || new Date(existing.expiresAt) <= new Date()
      || existing.customerEmail !== email)) {
      return result({ ok: false, message: "This bag cannot be updated." }, 409);
    }
    const now = new Date();
    const touchedAt = now.toISOString();
    const dueAt = new Date(now.getTime() + REMINDER_DELAY_HOURS * 3_600_000).toISOString();
    const expiresAt = new Date(now.getTime() + CART_LIFETIME_DAYS * 86_400_000).toISOString();
    let cart;
    let token: string;
    if (existing) {
      token = String(body.token);
      cart = await payload.update({
        collection: "saved-carts", id: existing.id, overrideAccess: true,
        data: { items, lastTouchedAt: touchedAt, expiresAt, reminderEligibleAt: dueAt, revision: (existing.revision ?? 0) + 1 },
      });
    } else {
      const active = await payload.find({
        collection: "saved-carts", where: { and: [
          { customerEmail: { equals: email } }, { status: { equals: "active" } },
        ] }, limit: 4, depth: 0,
      });
      if (active.docs.length >= 3) return result({ ok: false, message: "Too many active saved bags." }, 429);
      const created = await payload.create({
        collection: "saved-carts", overrideAccess: true,
        data: {
          tokenHash: randomBytes(32).toString("hex"), customerEmail: email, items,
          status: "active", lastTouchedAt: touchedAt, expiresAt, reminderEligibleAt: dueAt,
          consentAt: touchedAt, consentVersion: CONSENT_VERSION, revision: 1,
        },
      });
      token = cartToken(Number(created.id));
      cart = await payload.update({
        collection: "saved-carts", id: created.id, overrideAccess: true,
        data: { tokenHash: cartTokenHash(token) },
      });
    }
    // The cart itself is usable even if identity reconciliation is retried
    // later; only a Payload worker, never this HTTP route, calls Loops.
    try {
      await reconcileCustomer(payload, email, cart.consentAt);
      if (!cart.reminderSentAt) await queueCrmEvent(payload, {
        kind: "loops-cart", referenceId: Number(cart.id),
        eventKey: `loops:cart:${cart.id}:${cart.revision}`, nextAttemptAt: dueAt,
      });
    } catch {
      console.error("[crm] Saved bag; consent reconciliation failed. Audit locally; no late reminder is backfilled.");
    }
    return result({ ok: true, token, expiresAt });
  } catch {
    console.error("[crm] Could not process saved bag.");
    return result({ ok: false, message: "Bag recovery is temporarily unavailable." }, 503);
  }
}

/** Removing a saved bag is not equivalent to unsubscribing from all marketing.
 * Only an explicit checkbox withdrawal sends `withdraw: true`. */
export async function DELETE(request: Request) {
  if (!matchesOrigin(request)) return result({ ok: false }, 403);
  const body = await bodyOf(request);
  if (!body) return result({ ok: false }, 400);
  try {
    const payload = await getPayload({ config });
    const cart = await findSavedCart(payload, body.token);
    if (cart?.status === "active") {
      await payload.update({ collection: "saved-carts", id: cart.id, data: { status: "revoked" }, overrideAccess: true });
      if (body.withdraw === true) await setProviderOptOut(payload, cart.customerEmail, "unsubscribed", "checkout-withdrawal");
    }
    return result({ ok: true });
  } catch {
    return result({ ok: false }, 503);
  }
}
