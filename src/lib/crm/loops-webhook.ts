import { createHmac, timingSafeEqual } from "node:crypto";

/** A placeholder or mistyped key must never permit outbound email when the
 * corresponding opt-out webhooks cannot be verified. Loops supplies a whsec_
 * prefix followed by a base64-encoded signing key. */
export function hasValidLoopsSigningSecret(value: string | undefined): boolean {
  if (!value?.startsWith("whsec_")) return false;
  const encoded = value.slice(6);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) return false;
  const key = Buffer.from(encoded, "base64");
  return key.length >= 16 && key.toString("base64").replace(/=+$/, "") === encoded.replace(/=+$/, "");
}

/** Implements Loops' documented whsec_ base64 HMAC signature over
 * `${Webhook-Id}.${Webhook-Timestamp}.${rawBody}`. No new SDK dependency. */
export function verifyLoopsWebhook(
  headers: Headers, rawBody: string, signingSecret: string,
  nowMs = Date.now(),
): string | null {
  const id = headers.get("webhook-id");
  const timestamp = headers.get("webhook-timestamp");
  const signature = headers.get("webhook-signature");
  if (!id || id.length > 150 || !timestamp || !/^\d{10}$/.test(timestamp)
    || !signature || signature.length > 2048 || !hasValidLoopsSigningSecret(signingSecret)) return null;
  const seconds = Number(timestamp);
  if (Math.abs(nowMs / 1000 - seconds) > 300) return null;
  const key = Buffer.from(signingSecret.slice(6), "base64");
  const expected = createHmac("sha256", key).update(`${id}.${timestamp}.${rawBody}`).digest("base64");
  const candidates = signature.trim().split(/\s+/);
  if (candidates.length > 8) return null;
  return candidates.some((entry) => {
    const [version, provided] = entry.split(",", 2);
    if (version !== "v1" || !provided) return false;
    const left = Buffer.from(expected);
    const right = Buffer.from(provided);
    return left.length === right.length && timingSafeEqual(left, right);
  }) ? id : null;
}
