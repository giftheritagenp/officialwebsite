import assert from "node:assert/strict";
import test from "node:test";

import { enqueueCustomer, enqueueOrder } from "../../src/lib/crm/outbox.ts";
import { validRunnerToken } from "../../src/lib/crm/runner-auth.ts";

const token = "a-unique-server-only-cron-secret-longer-than-32";

test("cron trigger requires an exact independent server-side bearer", () => {
  assert.equal(validRunnerToken(`Bearer ${token}`, token), true);
  assert.equal(validRunnerToken(`Bearer ${token}x`, token), false);
  assert.equal(validRunnerToken(`JWT ${token}`, token), false);
  assert.equal(validRunnerToken(null, token), false);
  assert.equal(validRunnerToken(`Bearer ${token}`, undefined), false);
  assert.equal(validRunnerToken("Bearer short", "short"), false);
});

test("disabled CRM never queues old email; standalone mode queues only new transactional orders", async () => {
  const old = Object.fromEntries(["CRM_ENABLED", "ORDER_CONFIRMATION_EMAIL_ENABLED", "LOOPS_ORDER_RECEIPT_ID", "LOOPS_ORDER_EVENT_NAME"].map((key) => [key, process.env[key]]));
  const kinds = [];
  const payload = { async create({ data }) { kinds.push(data.kind); return { id: kinds.length }; } };
  try {
    process.env.CRM_ENABLED = "false";
    process.env.ORDER_CONFIRMATION_EMAIL_ENABLED = "false";
    process.env.LOOPS_ORDER_RECEIPT_ID = "published-template";
    process.env.LOOPS_ORDER_EVENT_NAME = "order_paid";
    await enqueueOrder(payload, { id: 4, updatedAt: "2026-12-18T12:00:00Z", marketingConsent: true }, true);
    await enqueueCustomer(payload, { id: 7, updatedAt: "2026-12-18T12:00:00Z", marketingStatus: "granted" });
    assert.deepEqual(kinds, ["twenty-order", "twenty-customer"]);
    process.env.ORDER_CONFIRMATION_EMAIL_ENABLED = "true";
    kinds.length = 0;
    await enqueueOrder(payload, { id: 8, updatedAt: "2026-12-18T12:00:00Z", marketingConsent: true }, true);
    await enqueueOrder(payload, { id: 8, updatedAt: "2026-12-18T12:01:00Z", marketingConsent: true }, false);
    await enqueueCustomer(payload, { id: 8, updatedAt: "2026-12-18T12:01:00Z", marketingStatus: "granted" });
    assert.deepEqual(kinds, ["twenty-order", "loops-receipt", "twenty-order", "twenty-customer"]);
    process.env.ORDER_CONFIRMATION_EMAIL_ENABLED = "false";
    process.env.CRM_ENABLED = "true";
    kinds.length = 0;
    await enqueueCustomer(payload, { id: 8, updatedAt: "2026-12-18T12:02:00Z", marketingStatus: "granted" },
      { context: { skipLoopsContact: true } });
    assert.deepEqual(kinds, ["twenty-customer"]); // resegmenting never starts a marketing workflow
    kinds.length = 0;
    await enqueueOrder(payload, { id: 5, updatedAt: "2026-12-18T12:01:00Z", marketingConsent: false }, true);
    assert.deepEqual(kinds, ["twenty-order", "loops-receipt"]);
    kinds.length = 0;
    await enqueueOrder(payload, { id: 6, updatedAt: "2026-12-18T12:02:00Z", marketingConsent: true }, true);
    assert.deepEqual(kinds, ["twenty-order", "loops-receipt", "loops-order"]);
  } finally {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
