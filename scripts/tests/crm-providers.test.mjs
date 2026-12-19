import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";

import { LoopsClient, ProviderFailure, TwentyClient } from "../../src/lib/crm/providers.ts";

async function withServer(handler, run) {
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : undefined;
    const [status, data, headers = {}] = handler(req, body);
    res.writeHead(status, { "Content-Type": "application/json", ...headers });
    res.end(JSON.stringify(data));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    return await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

const customer = {
  id: 8, email: "ada@example.com", fullName: "Ada Sharma", marketingStatus: "granted",
  firstOrderAt: "2026-12-01T10:00:00.000Z", lastOrderAt: "2026-12-18T10:00:00.000Z",
  eligibleOrderCount: 2, lifetimeValueNpr: 5800,
  journeySegment: "acquisition", journeyOrderCount: 2,
};
const order = {
  id: 32, orderNumber: "GHN-32", status: "pending", total: 3900,
  placedAt: "2026-12-18T10:00:00.000Z", customerId: 8, customerEmail: "ada@example.com",
};

test("Twenty upsert is source-ID keyed, relates orders, and reflects status updates", async () => {
  const requests = [];
  const people = [];
  const orders = [];
  await withServer((req, body) => {
    const url = new URL(req.url, "http://localhost");
    requests.push({ method: req.method, path: url.pathname, filter: url.searchParams.get("filter"), body, auth: req.headers.authorization });
    assert.equal(req.headers.authorization, "Bearer test-twenty-key");
    if (req.method === "GET" && url.pathname === "/rest/people") {
      return [200, { data: { people: people.filter((p) => p.ghnCustomerId === url.searchParams.get("filter")?.split(":")[1]) } }];
    }
    if (req.method === "GET" && url.pathname === "/rest/giftOrders") {
      return [200, { data: { giftOrders: orders.filter((o) => o.ghnOrderId === url.searchParams.get("filter")?.split(":")[1]) } }];
    }
    if (req.method === "POST" && url.pathname === "/rest/people") {
      people.push({ id: "person-id-8", ...body }); return [201, { data: { createPerson: people.at(-1) } }];
    }
    if (req.method === "PATCH" && url.pathname === "/rest/people/person-id-8") {
      Object.assign(people[0], body); return [200, { data: { updatePerson: people[0] } }];
    }
    if (req.method === "POST" && url.pathname === "/rest/giftOrders") {
      orders.push({ id: "order-id-32", ...body }); return [201, { data: { createGiftOrder: orders.at(-1) } }];
    }
    if (req.method === "PATCH" && url.pathname === "/rest/giftOrders/order-id-32") {
      Object.assign(orders[0], body); return [200, { data: { updateGiftOrder: orders[0] } }];
    }
    return [404, { message: "No route" }];
  }, async (base) => {
    const api = new TwentyClient(base, "test-twenty-key");
    assert.equal(await api.upsertPerson(customer), "person-id-8");
    assert.equal(await api.upsertOrder(order, "person-id-8"), "order-id-32");
    assert.equal(orders[0].ghnCustomerId, "person-id-8");
    assert.equal(orders[0].ghnEligibleRevenueNpr, 0);
    assert.equal(orders[0].ghnCurrencyCode, "NPR");
    assert.equal(people[0].ghnJourneySegment, "Acquisition Funnel");
    assert.equal(people[0].ghnJourneyOrderCount, 2);
    assert.equal(await api.upsertPerson({ ...customer, lifetimeValueNpr: 6000,
      journeySegment: "retention", journeyOrderCount: 3 }), "person-id-8");
    assert.equal(people[0].ghnJourneySegment, "Retention Funnel");
    assert.equal(people[0].ghnJourneyOrderCount, 3);
    assert.equal(await api.upsertPerson({ ...customer, journeySegment: null,
      journeyOrderCount: 0 }), "person-id-8");
    assert.equal(people[0].ghnJourneySegment, null);
    assert.equal(people[0].ghnJourneyOrderCount, 0);
    assert.equal(await api.upsertOrder({ ...order, status: "paid" }, "person-id-8"), "order-id-32");
    assert.equal(orders[0].ghnEligibleRevenueNpr, 3900);
    assert.equal(orders.length, 1);
    assert.equal(people.length, 1);
    assert.deepEqual(people[0].emails, { primaryEmail: customer.email });
  });
  assert.equal(requests.filter((req) => req.method === "POST").length, 2);
  assert.ok(requests.some((req) => req.filter === "ghnCustomerId[eq]:8"));
  assert.ok(requests.some((req) => req.filter === "ghnOrderId[eq]:32"));
});

test("Loops never enrolls unconsenting buyers, re-subscribes opt-outs or adds transactional recipients to marketing", async () => {
  const calls = [];
  let subscribed = null;
  await withServer((req, body) => {
    const url = new URL(req.url, "http://localhost");
    calls.push({ method: req.method, path: url.pathname, body, idempotencyKey: req.headers["idempotency-key"] });
    assert.equal(req.headers.authorization, "Bearer loops-key");
    if (req.method === "GET" && url.pathname === "/api/v1/contacts/find") {
      return [200, subscribed === null ? [] : [{ email: url.searchParams.get("email"), subscribed }]];
    }
    if (req.method === "PUT" && url.pathname === "/api/v1/contacts/update") {
      subscribed = body.subscribed ?? true;
      return [200, { success: true, id: "loops-8" }];
    }
    if (req.method === "POST" && url.pathname === "/api/v1/transactional") return [200, { success: true, emailId: "queued" }];
    if (req.method === "POST" && url.pathname === "/api/v1/events/send") {
      return [409, { success: false, message: "Request with idempotency key has already been processed." }];
    }
    return [404, { success: false }];
  }, async (base) => {
    const api = new LoopsClient("loops-key", base);
    assert.equal(await api.syncContact({ ...customer, marketingStatus: "unknown" }), false);
    assert.equal(calls.length, 0);
    assert.equal(await api.syncContact(customer), true);
    assert.equal(subscribed, true);
    const creation = calls.find((call) => call.method === "PUT");
    assert.equal(Object.hasOwn(creation.body, "subscribed"), false);
    await api.sendReceipt("guest@example.com", "published-template", {
      orderNumber: "GHN-32", deliveryFrom: "19 December 2026", deliveryTo: "20 December 2026",
      items: [{ name: "Himalayan Cedar Candle", variant: "One size", quantity: 2,
        unitPrice: "Rs 1,850", lineTotal: "Rs 3,700" }],
    }, "receipt:32");
    const receipt = calls.find((call) => call.path === "/api/v1/transactional");
    assert.equal(receipt.body.addToAudience, false);
    assert.equal(receipt.body.dataVariables.items[0].lineTotal, "Rs 3,700");
    assert.equal(receipt.body.dataVariables.deliveryTo, "20 December 2026");
    assert.equal(receipt.idempotencyKey, "receipt:32");
    await api.sendEvent(customer.email, "order_placed", { orderNumber: "GHN-32" }, "order:32");
    assert.equal(calls.at(-1).idempotencyKey, "order:32");
    subscribed = false;
    const before = calls.length;
    assert.equal(await api.syncContact(customer), false);
    assert.equal(calls.length, before + 1); // only find, no PUT
    await api.syncContact({ ...customer, marketingStatus: "unsubscribed" });
    assert.equal(calls.filter((call) => call.method === "PUT").length, 1);
  });
});

test("Twenty refuses plain HTTP off-loopback and errors never include provider response bodies", async () => {
  assert.throws(() => new TwentyClient("http://somewhere.example", "secret"), (error) => {
    assert.ok(error instanceof ProviderFailure);
    assert.equal(error.code, "HTTPS_REQUIRED");
    return true;
  });
  await withServer(() => [429, { email: "private@example.com", secret: "do-not-log" }, { "Retry-After": "2" }], async (base) => {
    await assert.rejects(new TwentyClient(base, "secret").findPerson(8), (error) => {
      assert.equal(error.code, "HTTP_429");
      assert.equal(error.retryAfterMs, 2000);
      assert.doesNotMatch(error.message, /private|do-not-log/);
      return true;
    });
  });
});
