import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { createClient } from "@libsql/client";
import { erasedEmailHash } from "../../src/lib/crm/tokens.ts";
import { dispatchCrmEvents } from "../../src/lib/crm/worker.ts";

const now = new Date().toISOString();
const buyer = "worker-qa@example.invalid";

async function fixture() {
  const dir = await mkdtemp(join(tmpdir(), "crm-outbox-"));
  const client = createClient({ url: `file:${join(dir, "data.db")}` });
  await client.execute("CREATE TABLE crm_events(id INTEGER PRIMARY KEY, event_key TEXT, kind TEXT, reference_id INTEGER, state TEXT, attempts INTEGER, next_attempt_at TEXT, processing_at TEXT, processed_at TEXT, error_code TEXT, updated_at TEXT)");
  await client.execute("CREATE TABLE crm_erased_contacts(email_hash TEXT PRIMARY KEY, erased_at TEXT, mode TEXT)");
  await client.execute("CREATE TABLE crm_webhook_receipts(id TEXT PRIMARY KEY, received_at TEXT, processed_at TEXT)");
  const order = {
    id: 7, orderNumber: "GHN-7", customerEmail: buyer, customerName: "Local Worker",
    marketingConsent: false, total: 2400, status: "paid", createdAt: now, customer: null,
  };
  const orders = [order];
  const customers = [];
  const savedCarts = [];
  const payload = {
    db: { client },
    async find({ collection, where }) {
      if (collection === "crm-events") {
        const receiptsOnly = where?.and?.some((clause) => clause.kind?.equals === "loops-receipt");
        const rows = await client.execute(`SELECT * FROM crm_events WHERE state='pending' AND next_attempt_at<=? ${receiptsOnly ? "AND kind='loops-receipt'" : ""} ORDER BY next_attempt_at LIMIT 12`, [new Date().toISOString()]);
        return { docs: rows.rows.map((row) => ({ id: row.id, eventKey: row.event_key, kind: row.kind, referenceId: row.reference_id, state: row.state, attempts: row.attempts })) };
      }
      if (collection === "orders") {
        return { docs: orders.filter((item) =>
          (where?.id?.equals == null || item.id === where.id.equals)
          && (where?.customerEmail?.equals == null || item.customerEmail === where.customerEmail.equals)),
        hasNextPage: false };
      }
      if (collection === "customers") {
        const id = where?.id?.equals;
        const email = where?.email?.equals;
        return { docs: customers.filter((c) => (id == null || id === c.id)
          && (email == null || email === c.email)), hasNextPage: false };
      }
      if (collection === "saved-carts") return { docs: savedCarts, hasNextPage: false };
      throw new Error(`Unexpected collection ${collection}`);
    },
    async create({ collection, data }) {
      if (collection !== "customers") throw new Error(`Unexpected create ${collection}`);
      const created = { id: customers.length + 1, ...data, updatedAt: new Date().toISOString() };
      customers.push(created);
      return created;
    },
    async findByID({ collection, id }) {
      if (collection !== "orders") throw new Error(`Unexpected findByID ${collection}`);
      return orders.find((item) => item.id === id);
    },
    async update({ collection, id, data }) {
      if (collection === "crm-events") {
        await client.execute({
          sql: "UPDATE crm_events SET state=?, processed_at=?, processing_at=?, error_code=?, next_attempt_at=? WHERE id=?",
          args: [data.state, data.processedAt ?? null, data.processingAt ?? null, data.errorCode ?? null, data.nextAttemptAt ?? now, id],
        });
        return { id, ...data };
      }
      if (collection === "orders") return Object.assign(orders.find((item) => item.id === id), data);
      if (collection === "customers") return Object.assign(customers.find((item) => item.id === id), data);
      if (collection === "saved-carts") return Object.assign(savedCarts.find((item) => item.id === id), data);
      throw new Error(`Unexpected update ${collection}`);
    },
    async delete({ collection, id }) {
      if (collection !== "saved-carts") throw new Error(`Unexpected delete ${collection}`);
      savedCarts.splice(savedCarts.findIndex((item) => item.id === id), 1);
    },
  };
  return { client, payload, order, orders, customers, savedCarts, async close() { client.close(); await rm(dir, { recursive: true, force: true }); } };
}

test("outbox reconciles first, second and third orders into Twenty funnels, including cancellation", async () => {
  const f = await fixture();
  const calls = [];
  const people = [];
  const giftOrders = [];
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    calls.push(`${req.method} ${url.pathname}`);
    let data;
    if (req.method === "GET") {
      const sourceId = url.searchParams.get("filter")?.split(":")[1];
      data = url.pathname === "/rest/people"
        ? { data: { people: people.filter((person) => person.ghnCustomerId === sourceId) } }
        : { data: { giftOrders: giftOrders.filter((item) => item.ghnOrderId === sourceId) } };
    } else {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = JSON.parse(Buffer.concat(chunks).toString());
      if (req.method === "POST" && url.pathname === "/rest/people") {
        data = { data: { createPerson: { id: `p-${body.ghnCustomerId}`, ...body } } };
        people.push(data.data.createPerson);
      } else if (req.method === "PATCH" && url.pathname.startsWith("/rest/people/")) {
        const person = people.find((item) => item.id === url.pathname.split("/").at(-1));
        data = { data: { updatePerson: Object.assign(person, body) } };
      } else if (req.method === "POST" && url.pathname === "/rest/giftOrders") {
        data = { data: { createGiftOrder: { id: `o-${body.ghnOrderId}`, ...body } } };
        giftOrders.push(data.data.createGiftOrder);
      } else if (req.method === "PATCH" && url.pathname.startsWith("/rest/giftOrders/")) {
        const saved = giftOrders.find((item) => item.id === url.pathname.split("/").at(-1));
        data = { data: { updateGiftOrder: Object.assign(saved, body) } };
      } else throw new Error(`Unexpected API ${url.pathname}`);
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const old = Object.fromEntries(["CRM_ENABLED", "CRM_HMAC_SECRET", "TWENTY_URL", "TWENTY_API_KEY"].map((key) => [key, process.env[key]]));
  try {
    process.env.CRM_ENABLED = "true";
    process.env.CRM_HMAC_SECRET = "qa-only-hmac-secret-1234567890123456789";
    process.env.TWENTY_URL = `http://127.0.0.1:${server.address().port}`;
    process.env.TWENTY_API_KEY = "test-core-key";
    await f.client.execute({
      sql: "INSERT INTO crm_events(id,event_key,kind,reference_id,state,attempts,next_attempt_at) VALUES(1,'twenty:order:7:initial','twenty-order',7,'pending',0,?)",
      args: [now],
    });
    assert.equal(await dispatchCrmEvents(f.payload), 1);
    assert.equal(await dispatchCrmEvents(f.payload), 0);
    assert.equal(f.customers.length, 1);
    assert.equal(f.customers[0].eligibleOrderCount, 1);
    assert.equal(f.customers[0].lifetimeValueNpr, 2400);
    assert.equal(f.order.customer, 1);
    assert.equal(giftOrders[0].ghnCustomerId, "p-1");
    assert.equal(giftOrders[0].ghnEligibleRevenueNpr, 2400);
    assert.equal(people[0].ghnJourneySegment, "Acquisition Funnel");
    assert.equal(people[0].ghnJourneyOrderCount, 1);
    assert.equal((await f.client.execute("SELECT state FROM crm_events WHERE id=1")).rows[0].state, "delivered");
    assert.equal(calls.filter((call) => call.startsWith("POST")).length, 2);
    for (const id of [8, 9]) {
      f.orders.push({ ...f.order, id, orderNumber: `GHN-${id}`, status: "pending", customer: null });
      await f.client.execute({
        sql: "INSERT INTO crm_events(id,event_key,kind,reference_id,state,attempts,next_attempt_at) VALUES(?,?, 'twenty-order', ?, 'pending', 0, ?)",
        args: [id, `twenty:order:${id}:initial`, id, now],
      });
      assert.equal(await dispatchCrmEvents(f.payload), 1);
      assert.equal(f.customers[0].journeyOrderCount, id === 8 ? 2 : 3);
      assert.equal(people[0].ghnJourneySegment, id === 8 ? "Acquisition Funnel" : "Retention Funnel");
      assert.equal(people[0].ghnJourneyOrderCount, id === 8 ? 2 : 3);
      assert.equal(people[0].ghnEligibleOrderCount, 1); // pending orders are not paid
      assert.equal(f.customers.length, 1);
    }
    f.orders[2].status = "cancelled";
    await f.client.execute({
      sql: "INSERT INTO crm_events(id,event_key,kind,reference_id,state,attempts,next_attempt_at) VALUES(10,'twenty:order:9:cancelled','twenty-order',9,'pending',0,?)",
      args: [now],
    });
    assert.equal(await dispatchCrmEvents(f.payload), 1);
    assert.equal(f.customers[0].journeySegment, "acquisition");
    assert.equal(f.customers[0].journeyOrderCount, 2);
    assert.equal(people[0].ghnJourneySegment, "Acquisition Funnel");
    assert.equal(people[0].ghnJourneyOrderCount, 2);
    assert.equal(giftOrders.length, 3); // no duplicate People or Gift Orders
    assert.equal(people.length, 1);
    assert.equal(calls.filter((call) => call.startsWith("POST")).length, 4);
    assert.ok(calls.every((call) => call.startsWith("GET") || call.startsWith("POST") || call.startsWith("PATCH")));
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await f.close();
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test("receipt-only runner emails itemized confirmation without Twenty or marketing", async () => {
  const f = await fixture();
  const old = Object.fromEntries([
    "CRM_ENABLED", "ORDER_CONFIRMATION_EMAIL_ENABLED", "CRM_HMAC_SECRET", "LOOPS_API_KEY",
    "LOOPS_SIGNING_SECRET", "LOOPS_ORDER_RECEIPT_ID", "LOOPS_ORDER_EVENT_NAME",
  ].map((key) => [key, process.env[key]]));
  const fetchBefore = globalThis.fetch;
  const sent = [];
  try {
    process.env.CRM_ENABLED = "false";
    process.env.ORDER_CONFIRMATION_EMAIL_ENABLED = "true";
    process.env.CRM_HMAC_SECRET = "qa-only-hmac-secret-1234567890123456789";
    process.env.LOOPS_API_KEY = "qa-only-not-a-live-key";
    process.env.LOOPS_SIGNING_SECRET = `whsec_${Buffer.from("qa-only-webhook-signing-key-longer-than-16").toString("base64")}`;
    process.env.LOOPS_ORDER_RECEIPT_ID = "qa-published-template";
    process.env.LOOPS_ORDER_EVENT_NAME = "marketing-do-not-send";
    f.order.status = "pending";
    f.order.createdAt = new Date().toISOString();
    f.order.items = [{ title: "Himalayan Cedar Candle", variant: "One size", price: 1850, quantity: 1 }];
    Object.assign(f.order, { subtotal: 1850, discountAmount: 0, shipping: 150, total: 2000, paymentMethod: "cod" });
    globalThis.fetch = async (url, options) => {
      assert.equal(new URL(url).pathname, "/api/v1/transactional");
      sent.push({ payload: JSON.parse(options.body), key: options.headers["Idempotency-Key"] });
      return Response.json({ success: true, emailId: "qa-queued-id" });
    };
    await f.client.execute({
      sql: "INSERT INTO crm_events(id,event_key,kind,reference_id,state,attempts,next_attempt_at) VALUES(1,'twenty:order:7:initial','twenty-order',7,'pending',0,?)",
      args: [now],
    });
    await f.client.execute({
      sql: "INSERT INTO crm_events(id,event_key,kind,reference_id,state,attempts,next_attempt_at) VALUES(2,'loops:receipt:7','loops-receipt',7,'pending',0,?)",
      args: [now],
    });
    assert.equal(await dispatchCrmEvents(f.payload), 1);
    assert.equal((await f.client.execute("SELECT state FROM crm_events WHERE id=1")).rows[0].state, "pending");
    assert.equal((await f.client.execute("SELECT state FROM crm_events WHERE id=2")).rows[0].state, "delivered");
    assert.equal(sent.length, 1);
    assert.equal(sent[0].key, "loops:receipt:7");
    assert.equal(sent[0].payload.addToAudience, false);
    assert.equal(sent[0].payload.email, buyer);
    assert.equal(sent[0].payload.dataVariables.items[0].lineTotal, "Rs 1,850");
    assert.equal(sent[0].payload.dataVariables.total, "Rs 2,000");
    assert.ok(sent[0].payload.dataVariables.deliveryFrom);
    assert.equal(await dispatchCrmEvents(f.payload), 0);
    assert.equal(sent.length, 1);
  } finally {
    globalThis.fetch = fetchBefore;
    await f.close();
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test("late confirmations are blocked rather than emailing an expired delivery estimate", async () => {
  const f = await fixture();
  const old = Object.fromEntries([
    "CRM_ENABLED", "ORDER_CONFIRMATION_EMAIL_ENABLED", "CRM_HMAC_SECRET",
  ].map((key) => [key, process.env[key]]));
  try {
    process.env.CRM_ENABLED = "false";
    process.env.ORDER_CONFIRMATION_EMAIL_ENABLED = "true";
    process.env.CRM_HMAC_SECRET = "qa-only-hmac-secret-1234567890123456789";
    f.order.createdAt = "2026-12-01T00:00:00.000Z";
    await f.client.execute({
      sql: "INSERT INTO crm_events(id,event_key,kind,reference_id,state,attempts,next_attempt_at) VALUES(3,'loops:receipt:7','loops-receipt',7,'pending',0,?)",
      args: [now],
    });
    assert.equal(await dispatchCrmEvents(f.payload), 1);
    const row = (await f.client.execute("SELECT state,error_code FROM crm_events WHERE id=3")).rows[0];
    assert.equal(row.state, "blocked");
    assert.equal(row.error_code, "RECEIPT_TOO_LATE");
  } finally {
    await f.close();
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test("cancelled, erased, or bounced orders never send an order confirmation", async () => {
  const f = await fixture();
  const old = Object.fromEntries([
    "CRM_ENABLED", "ORDER_CONFIRMATION_EMAIL_ENABLED", "CRM_HMAC_SECRET",
  ].map((key) => [key, process.env[key]]));
  const fetchBefore = globalThis.fetch;
  try {
    process.env.CRM_ENABLED = "false";
    process.env.ORDER_CONFIRMATION_EMAIL_ENABLED = "true";
    process.env.CRM_HMAC_SECRET = "qa-only-hmac-secret-1234567890123456789";
    globalThis.fetch = () => { throw new Error("Email should not have been sent."); };
    const enqueue = async (id) => f.client.execute({
      sql: "INSERT INTO crm_events(id,event_key,kind,reference_id,state,attempts,next_attempt_at) VALUES(?,?,'loops-receipt',7,'pending',0,?)",
      args: [id, `qa:receipt:7:${id}`, now],
    });
    f.order.status = "cancelled";
    await enqueue(10);
    assert.equal(await dispatchCrmEvents(f.payload), 1);
    f.order.status = "pending";
    f.order.personalDataErased = true;
    await enqueue(11);
    assert.equal(await dispatchCrmEvents(f.payload), 1);
    f.order.personalDataErased = false;
    f.customers.push({ id: 1, email: buyer, marketingStatus: "bounced" });
    await enqueue(12);
    assert.equal(await dispatchCrmEvents(f.payload), 1);
    const states = (await f.client.execute("SELECT state FROM crm_events ORDER BY id")).rows;
    assert.ok(states.every((row) => row.state === "delivered")); // acknowledged without provider call
  } finally {
    globalThis.fetch = fetchBefore;
    await f.close();
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test("a completed cart cannot queue a Loops reminder, even if its outbox entry is due", async () => {
  const f = await fixture();
  const old = Object.fromEntries(["CRM_ENABLED", "CRM_HMAC_SECRET", "CRM_CART_RECOVERY_ENABLED"].map((key) => [key, process.env[key]]));
  try {
    process.env.CRM_ENABLED = "true";
    process.env.CRM_CART_RECOVERY_ENABLED = "true";
    process.env.CRM_HMAC_SECRET = "qa-only-hmac-secret-1234567890123456789";
    f.savedCarts.push({ id: 3, status: "completed", customerEmail: buyer, revision: 1 });
    await f.client.execute({
      sql: "INSERT INTO crm_events(id,event_key,kind,reference_id,state,attempts,next_attempt_at) VALUES(2,'loops:cart:3:1','loops-cart',3,'pending',0,?)",
      args: [now],
    });
    assert.equal(await dispatchCrmEvents(f.payload), 1);
    assert.equal((await f.client.execute("SELECT state FROM crm_events WHERE id=2")).rows[0].state, "delivered");
  } finally {
    await f.close();
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test("malformed Loops webhook key blocks outbound contact sync before any network call", async () => {
  const f = await fixture();
  const old = Object.fromEntries(["CRM_ENABLED", "CRM_HMAC_SECRET", "LOOPS_API_KEY", "LOOPS_SIGNING_SECRET"].map((key) => [key, process.env[key]]));
  const originalFetch = globalThis.fetch;
  try {
    process.env.CRM_ENABLED = "true";
    process.env.CRM_HMAC_SECRET = "qa-only-hmac-secret-1234567890123456789";
    process.env.LOOPS_API_KEY = "test-only-not-a-provider-key";
    process.env.LOOPS_SIGNING_SECRET = "whsec_from_loops_webhooks_settings";
    globalThis.fetch = () => { throw new Error("External request was attempted."); };
    f.customers.push({ id: 1, email: buyer, marketingStatus: "granted", fullName: "Local Worker" });
    await f.client.execute({
      sql: "INSERT INTO crm_events(id,event_key,kind,reference_id,state,attempts,next_attempt_at) VALUES(4,'loops:contact:1:initial','loops-contact',1,'pending',0,?)",
      args: [now],
    });
    assert.equal(await dispatchCrmEvents(f.payload), 1);
    const row = (await f.client.execute("SELECT state, error_code FROM crm_events WHERE id=4")).rows[0];
    assert.deepEqual({ state: row.state, errorCode: row.error_code }, { state: "blocked", errorCode: "NOT_CONFIGURED" });
  } finally {
    globalThis.fetch = originalFetch;
    await f.close();
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test("erasure tombstones suppress even a freshly placed order's queued sync", async () => {
  const f = await fixture();
  const old = Object.fromEntries(["CRM_ENABLED", "CRM_HMAC_SECRET", "TWENTY_URL", "TWENTY_API_KEY"].map((key) => [key, process.env[key]]));
  try {
    process.env.CRM_ENABLED = "true";
    process.env.CRM_HMAC_SECRET = "qa-only-hmac-secret-1234567890123456789";
    delete process.env.TWENTY_URL;
    delete process.env.TWENTY_API_KEY;
    await f.client.execute({
      sql: "INSERT INTO crm_erased_contacts(email_hash,erased_at,mode) VALUES(?,?,'anonymize')",
      args: [erasedEmailHash(buyer), now],
    });
    await f.client.execute({
      sql: "INSERT INTO crm_events(id,event_key,kind,reference_id,state,attempts,next_attempt_at) VALUES(3,'twenty:order:7:after-erasure','twenty-order',7,'pending',0,?)",
      args: [now],
    });
    assert.equal(await dispatchCrmEvents(f.payload), 1);
    assert.equal((await f.client.execute("SELECT state FROM crm_events WHERE id=3")).rows[0].state, "delivered");
    assert.equal(f.customers.length, 0); // skipped before provider configuration is consulted
  } finally {
    await f.close();
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
