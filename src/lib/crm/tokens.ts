import { createHmac, timingSafeEqual } from "node:crypto";

/** Keep this key stable for the life of saved carts and erasure tombstones.
 * It is never a NEXT_PUBLIC_* variable and must be backed up securely. */
function secret(): string {
  const key = process.env.CRM_HMAC_SECRET;
  if (!key || key.length < 32) throw new Error("CRM_HMAC_SECRET must be a random 32+ character server secret.");
  return key;
}

function digest(domain: string, input: string, output: "hex" | "base64url"): string {
  return createHmac("sha256", secret()).update(`${domain}:${input}`).digest(output);
}

/** A capability token can be reconstructed by the delayed email worker without
 * persisting a bearer secret in Payload. Revoke it by clearing its stored HMAC. */
export function cartToken(id: number): string {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Invalid cart ID.");
  return `${id}.${digest("cart", String(id), "base64url")}`;
}

export function cartTokenHash(token: string): string {
  return digest("stored-cart", token, "hex");
}

export function cartTokenId(token: unknown): number | null {
  if (typeof token !== "string" || token.length > 65) return null;
  const match = /^([1-9]\d{0,10})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!match) return null;
  const id = Number(match[1]);
  if (!Number.isSafeInteger(id)) return null;
  const expected = Buffer.from(cartToken(id));
  const received = Buffer.from(token);
  return expected.length === received.length && timingSafeEqual(expected, received) ? id : null;
}

export function erasedEmailHash(normalizedEmail: string): string {
  return digest("erased-email", normalizedEmail, "hex");
}
