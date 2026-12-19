import assert from "node:assert/strict";
import test from "node:test";

import { reminderIsDue } from "../../src/lib/crm/saved-cart.ts";
import { cartToken, cartTokenHash, cartTokenId, erasedEmailHash } from "../../src/lib/crm/tokens.ts";
import { matchesOrigin } from "../../src/lib/crm/request-security.ts";

test("cart capabilities are signed, revocable and not recoverable from their stored hash", () => {
  const original = process.env.CRM_HMAC_SECRET;
  process.env.CRM_HMAC_SECRET = "qa-only-unique-hmac-secret-1234567890";
  try {
    const token = cartToken(42);
    assert.equal(cartTokenId(token), 42);
    assert.equal(cartTokenId(`${token.slice(0, -1)}X`), null);
    assert.equal(cartTokenId("42." + "a".repeat(43)), null);
    assert.equal(cartTokenId("not-a-cart-token"), null);
    assert.notEqual(cartTokenHash(token), token);
    assert.equal(cartTokenHash(token).length, 64);
    assert.notEqual(erasedEmailHash("ada@example.com"), cartTokenHash("ada@example.com"));
    process.env.CRM_HMAC_SECRET = "qa-different-secret-1234567890-and-more";
    assert.equal(cartTokenId(token), null);
  } finally {
    if (original === undefined) delete process.env.CRM_HMAC_SECRET;
    else process.env.CRM_HMAC_SECRET = original;
  }
});

test("a reminder requires a 24h inactive opt-in and no completed/revoked/sent cart", () => {
  const now = new Date("2026-12-18T12:00:00.000Z");
  const due = {
    status: "active", lastTouchedAt: "2026-12-17T11:59:00.000Z",
    reminderEligibleAt: "2026-12-18T11:59:00.000Z",
    expiresAt: "2026-12-19T12:00:00.000Z", reminderSentAt: null,
  };
  assert.equal(reminderIsDue(due, now), true);
  assert.equal(reminderIsDue({ ...due, status: "completed" }, now), false);
  assert.equal(reminderIsDue({ ...due, status: "revoked" }, now), false);
  assert.equal(reminderIsDue({ ...due, reminderSentAt: now.toISOString() }, now), false);
  assert.equal(reminderIsDue({ ...due, lastTouchedAt: now.toISOString() }, now), false);
  assert.equal(reminderIsDue({ ...due, expiresAt: now.toISOString() }, now), false);
  assert.equal(reminderIsDue({ ...due,
    reminderEligibleAt: "2026-12-14T11:59:00.000Z",
    lastTouchedAt: "2026-12-13T11:59:00.000Z",
  }, now), false); // do not send a stale marketing email after a long outage
});

test("Origin check uses the actual forwarded browser host, not 0.0.0.0", () => {
  const request = (origin) => new Request("http://0.0.0.0:3212/api/crm/cart", {
    headers: { Origin: origin, Host: "localhost:3212", "x-forwarded-host": "localhost:3212" },
  });
  assert.equal(matchesOrigin(request("http://localhost:3212")), true);
  assert.equal(matchesOrigin(request("https://other.example")), false);
  assert.equal(matchesOrigin(new Request("http://0.0.0.0:3212/api/crm/cart")), false);
  assert.equal(matchesOrigin(new Request("http://0.0.0.0:3212/api/crm/cart", {
    headers: { Host: "localhost:3212", "sec-fetch-site": "same-origin" },
  })), true);
  assert.equal(matchesOrigin(new Request("http://0.0.0.0:3212/api/crm/cart", {
    headers: { Host: "localhost:3212", "sec-fetch-site": "cross-site" },
  })), false);
});
