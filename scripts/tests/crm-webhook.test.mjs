import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";

import { hasValidLoopsSigningSecret, verifyLoopsWebhook } from "../../src/lib/crm/loops-webhook.ts";

const signingSecret = `whsec_${Buffer.from("a very private webhook signing secret").toString("base64")}`;
const raw = JSON.stringify({ eventName: "contact.unsubscribed", contactIdentity: { email: "qa@example.invalid" } });
const timestamp = "1797076800";
const now = Number(timestamp) * 1000;
const sign = (body) => createHmac("sha256", Buffer.from(signingSecret.slice(6), "base64"))
  .update(`delivery-id.${timestamp}.${body}`).digest("base64");
const headers = (body) => new Headers({
  "Webhook-Id": "delivery-id", "Webhook-Timestamp": timestamp, "Webhook-Signature": `v1,${sign(body)}`,
});

test("Loops signature is verified over raw body, timestamp and delivery ID", () => {
  assert.equal(hasValidLoopsSigningSecret(signingSecret), true);
  assert.equal(hasValidLoopsSigningSecret("whsec_from_loops_webhooks_settings"), false);
  assert.equal(hasValidLoopsSigningSecret("whsec_" + Buffer.from("too short").toString("base64")), false);
  assert.equal(hasValidLoopsSigningSecret(signingSecret.replace("whsec_", "")), false);
  assert.equal(verifyLoopsWebhook(headers(raw), raw, signingSecret, now), "delivery-id");
  assert.equal(verifyLoopsWebhook(headers(raw), `${raw} `, signingSecret, now), null);
  assert.equal(verifyLoopsWebhook(headers(raw), raw, signingSecret, now + 301_000), null);
  assert.equal(verifyLoopsWebhook(new Headers(), raw, signingSecret, now), null);
  assert.equal(verifyLoopsWebhook(headers(raw), raw, "whsec_invalid", now), null);
  const rotated = headers(raw);
  rotated.set("Webhook-Signature", `v1,invalid v1,${sign(raw)}`);
  assert.equal(verifyLoopsWebhook(rotated, raw, signingSecret, now), "delivery-id");
  rotated.set("Webhook-Timestamp", `${timestamp}.0`);
  assert.equal(verifyLoopsWebhook(rotated, raw, signingSecret, now), null);
  const oversized = headers(raw);
  oversized.set("Webhook-Signature", `v1,invalid `.repeat(9) + `v1,${sign(raw)}`);
  assert.equal(verifyLoopsWebhook(oversized, raw, signingSecret, now), null);
});
