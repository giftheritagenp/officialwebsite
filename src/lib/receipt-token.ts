import { createHmac, timingSafeEqual } from "node:crypto";

export type ReceiptTokenClaims = {
  orderId: string;
  orderNumber: string;
};

type TokenPayload = ReceiptTokenClaims & { version: 1 };

const MAX_TOKEN_LENGTH = 4096;

function sign(body: string, secret: string) {
  if (!secret) throw new Error("Receipt signing secret is missing.");
  return createHmac("sha256", secret).update(body).digest("base64url");
}

/**
 * A receipt link is a bearer capability, not a public order lookup. The payload
 * identifies the order and the HMAC prevents anyone from changing either value.
 * Keeping the signature here avoids adding a token column to existing orders.
 */
export function createReceiptToken(
  orderId: string | number,
  orderNumber: string,
  secret: string,
): string {
  const payload: TokenPayload = { version: 1, orderId: String(orderId), orderNumber };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${body}.${sign(body, secret)}`;
}

export function verifyReceiptToken(token: string, secret: string): ReceiptTokenClaims | null {
  if (!token || token.length > MAX_TOKEN_LENGTH) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, suppliedSignature] = parts;
  if (!body || !/^[A-Za-z0-9_-]+$/.test(suppliedSignature)) return null;

  let expectedSignature: Buffer;
  try {
    expectedSignature = Buffer.from(sign(body, secret), "base64url");
  } catch {
    return null;
  }
  const actualSignature = Buffer.from(suppliedSignature, "base64url");
  if (actualSignature.length !== expectedSignature.length
    || !timingSafeEqual(actualSignature, expectedSignature)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<TokenPayload>;
    if (payload.version !== 1 || typeof payload.orderId !== "string"
      || typeof payload.orderNumber !== "string" || !payload.orderNumber) return null;
    const orderId = Number(payload.orderId);
    if (!Number.isSafeInteger(orderId) || orderId < 1 || String(orderId) !== payload.orderId) return null;
    return { orderId: payload.orderId, orderNumber: payload.orderNumber };
  } catch {
    return null;
  }
}
