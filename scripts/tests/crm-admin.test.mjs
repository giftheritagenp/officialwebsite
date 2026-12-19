import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { createClient } from "@libsql/client";

import { Users } from "../../src/collections/Users.ts";
import { validSeedToken } from "../../src/lib/admin/seed-auth.ts";
import { crmReadiness } from "../../src/lib/crm/admin-readiness.ts";
import { previewTwentyBackfill, queueTwentyBackfill, retryBlockedEvent } from "../../src/lib/crm/admin-queue.ts";

test("admin preflight reports local blockers without claiming live provider readiness or leaking keys", () => {
  const missing = crmReadiness({});
  assert.equal(missing.fullCrm, false);
  assert.equal(missing.configComplete, false);
  assert.ok(missing.blockers.some((item) => item.includes("Twenty")));
  const secret = "just-a-placeholder-with-32-characters-not-a-real-secret";
  const configuredEnv = {
    CRM_ENABLED: "true", CRM_CART_RECOVERY_ENABLED: "true",
    TWENTY_URL: "https://crm.invalid", TWENTY_API_KEY: secret, LOOPS_API_KEY: secret,
    LOOPS_SIGNING_SECRET: `whsec_${Buffer.alloc(24, 1).toString("base64")}`,
    CRM_HMAC_SECRET: secret, CRM_RUNNER_TOKEN: secret,
    LOOPS_ORDER_RECEIPT_ID: "qa-template", LOOPS_ORDER_EVENT_NAME: "qa-order",
    LOOPS_CART_EVENT_NAME: "qa-cart", NEXT_PUBLIC_SITE_URL: "https://store.invalid",
    PAYLOAD_SECRET: "unique-placeholder-for-test-only-local-admin-secret-32",
  };
  const configured = crmReadiness(configuredEnv);
  assert.equal(configured.configComplete, true);
  assert.equal(configured.cartRecovery, true);
  assert.ok(!JSON.stringify(configured).includes(secret));
  assert.ok(!("liveReady" in configured)); // test keys do not prove deployment
  assert.equal(crmReadiness({ ...{
    PAYLOAD_SECRET: "change-me-to-a-long-random-string",
    TWENTY_URL: "https://",
    CRM_ENABLED: "true",
  } }).configComplete, false);
  assert.ok(crmReadiness({ PAYLOAD_SECRET: "change-me-to-a-long-random-string" })
    .blockers.some((item) => item.includes("PAYLOAD_SECRET")));
  assert.ok(crmReadiness({ ...configuredEnv, SEED_TOKEN: secret, TWENTY_PROVISION_KEY: secret })
    .blockers.some((item) => item.includes("SEED_TOKEN")));
  assert.equal(crmReadiness({ ...configuredEnv, SEED_TOKEN: secret }).configComplete, false);
  assert.equal(crmReadiness({ ...configuredEnv, TWENTY_PROVISION_KEY: secret }).configComplete, false);
  assert.equal(crmReadiness({ ...{
    CRM_ENABLED: "true", CRM_HMAC_SECRET: secret, CRM_RUNNER_TOKEN: secret,
  }, CRM_WORKER_AUTORUN: "true", CRM_ERASURE_WINDOW: "true" }).runnerPaused, true);
});

test("staff cannot create or delete users, change roles, or edit another user's profile", () => {
  const anonymous = { req: { user: null } };
  const staff = { req: { user: { id: 42, role: "staff" } } };
  const admin = { req: { user: { id: 1, role: "admin" } } };
  assert.equal(Users.access.admin(anonymous), false);
  assert.equal(Users.access.create(anonymous), false);
  assert.equal(Users.access.create(staff), false);
  assert.equal(Users.access.delete(staff), false);
  assert.deepEqual(Users.access.read(staff), { id: { equals: 42 } });
  assert.deepEqual(Users.access.update(staff), { id: { equals: 42 } });
  assert.equal(Users.access.create(admin), true);
  assert.equal(Users.access.delete(admin), true);
  const role = Users.fields.find((field) => field.name === "role");
  assert.equal(role.access.update(staff), false);
  assert.equal(role.access.create(staff), false);
  assert.equal(role.access.update(admin), true);
});

test("maintenance writers have no guessed/default seed token", () => {
  const key = "locally-generated-test-token-32-characters-plus";
  assert.equal(validSeedToken(null, undefined), false);
  assert.equal(validSeedToken("dev-seed-token", undefined), false);
  assert.equal(validSeedToken("dev-seed-token", "dev-seed-token"), false);
  assert.equal(validSeedToken("short", key), false);
  assert.equal(validSeedToken(key, undefined), false);
  assert.equal(validSeedToken(key, key), true);
});

test("admin backfill is bounded, repeatable, excludes erased orders and never queues Loops", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ghn-crm-admin-"));
  const db = createClient({ url: `file:${join(dir, "qa.db")}` });
  try {
    await db.execute("CREATE TABLE orders(id integer PRIMARY KEY, updated_at text NOT NULL, personal_data_erased integer DEFAULT 0)");
    await db.execute("CREATE TABLE customers(id integer PRIMARY KEY, updated_at text NOT NULL)");
    await db.execute(`CREATE TABLE crm_events(id integer PRIMARY KEY, event_key text NOT NULL UNIQUE,
      kind text NOT NULL,reference_id integer NOT NULL,state text NOT NULL,attempts integer DEFAULT 0,
      processing_at text,error_code text,next_attempt_at text NOT NULL)`);
    const inserts = Array.from({ length: 102 }, (_, i) => ({
      sql: "INSERT INTO orders(id,updated_at,personal_data_erased) VALUES(?,?,?)",
      args: [i + 1, "2026-12-18T00:00:00.000Z", i === 101 ? 1 : 0],
    }));
    await db.batch(inserts, "write");
    await db.execute("INSERT INTO customers(id,updated_at) VALUES(1,'2026-12-18T00:00:00.000Z')");
    assert.deepEqual(await previewTwentyBackfill(db), { missingOrders: 101, missingCustomers: 1 });
    const first = await queueTwentyBackfill(db);
    assert.equal(first.added, 101); // 100 orders + 1 customer
    assert.deepEqual(await previewTwentyBackfill(db), { missingOrders: 1, missingCustomers: 0 });
    const second = await queueTwentyBackfill(db);
    assert.equal(second.added, 1);
    assert.deepEqual(await previewTwentyBackfill(db), { missingOrders: 0, missingCustomers: 0 });
    assert.equal((await queueTwentyBackfill(db)).added, 0);
    const kinds = (await db.execute("SELECT kind,count(*) AS n FROM crm_events GROUP BY kind ORDER BY kind")).rows;
    assert.deepEqual(kinds.map((row) => [row.kind, row.n]), [["twenty-customer", 1], ["twenty-order", 101]]);
    assert.equal((await db.execute("SELECT count(*) AS n FROM crm_events WHERE reference_id=102")).rows[0].n, 0);
  } finally { db.close(); await rm(dir, { recursive: true, force: true }); }
});

test("admin single-event retry cannot override erasure, stale receipts or unreviewed emails", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ghn-crm-retry-"));
  const db = createClient({ url: `file:${join(dir, "qa.db")}` });
  try {
    await db.execute(`CREATE TABLE crm_events (id integer PRIMARY KEY,kind text,state text,
      error_code text,attempts integer,processing_at text,next_attempt_at text)`);
    await db.batch([
      [1, "twenty-order", "blocked", "NOT_CONFIGURED"],
      [2, "loops-receipt", "blocked", "HTTP_503"],
      [3, "twenty-order", "blocked", "ERASED"],
      [4, "loops-receipt", "blocked", "RECEIPT_TOO_LATE"],
      [5, "twenty-order", "pending", null],
    ].map(([id, kind, state, code]) => ({
      sql: "INSERT INTO crm_events(id,kind,state,error_code,attempts,next_attempt_at) VALUES(?,?,?,?,5,'2026-12-18T00:00:00.000Z')",
      args: [id, kind, state, code],
    })), "write");
    assert.equal((await retryBlockedEvent(db, 0, true)).ok, false);
    assert.equal((await retryBlockedEvent(db, 3, true)).ok, false);
    assert.equal((await retryBlockedEvent(db, 4, true)).ok, false);
    assert.equal((await retryBlockedEvent(db, 5, true)).ok, false);
    assert.equal((await retryBlockedEvent(db, 2, false)).ok, false);
    assert.equal((await retryBlockedEvent(db, 1, false)).ok, true);
    assert.equal((await retryBlockedEvent(db, 2, true)).ok, true);
    assert.equal((await retryBlockedEvent(db, 2, true)).ok, false);
    const changed = (await db.execute("SELECT state,attempts,error_code FROM crm_events WHERE id=2")).rows[0];
    assert.deepEqual([changed.state, changed.attempts, changed.error_code], ["pending", 0, null]);
  } finally { db.close(); await rm(dir, { recursive: true, force: true }); }
});
