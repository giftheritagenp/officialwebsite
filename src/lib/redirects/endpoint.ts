import { createHmac } from "node:crypto";

/**
 * Internal address of the cached redirect rules. The segment is derived from
 * PAYLOAD_SECRET so the rule list is readable by this deployment's proxy but
 * not by visitors. It is part of the path (not a header) so the CDN can cache
 * the response.
 */
export function redirectRulesToken(): string {
  return createHmac("sha256", process.env.PAYLOAD_SECRET?.trim() || "gift-heritage-dev-secret-change-me")
    .update("redirect-rules")
    .digest("hex")
    .slice(0, 32);
}

export function redirectRulesPath(): string {
  return `/api/redirect-rules/${redirectRulesToken()}`;
}
