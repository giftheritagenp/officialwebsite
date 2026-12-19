import assert from "node:assert/strict";
import test from "node:test";

import { Customers } from "../../src/collections/Customers.ts";
import { Orders } from "../../src/collections/Orders.ts";
import { countsTowardsRevenue } from "../../src/lib/crm/consent.ts";
import { customerSnapshot, reconcileCustomer } from "../../src/lib/crm/identity.ts";
import { customerJourney, journeyLabel } from "../../src/lib/crm/journey.ts";
import { PERSON_FIELDS } from "../../src/lib/crm/twenty-schema.ts";

const at = "2026-12-18T12:00:00.000Z";

test("zero, first, second and third distinct placed orders follow the two-funnel rule", () => {
  const orders = [
    { id: 1, status: "pending", paymentMethod: "online", paymentVerified: false,
      items: [{ title: "Candle", quantity: 9 }] },
    { id: 2, status: "pending", paymentMethod: "cod" },
    { id: 3, status: "pending", paymentMethod: "online", paymentVerified: false },
  ];
  assert.deepEqual(customerJourney([]), { journeyOrderCount: 0, journeySegment: null });
  assert.deepEqual(customerJourney(orders.slice(0, 1)), { journeyOrderCount: 1, journeySegment: "acquisition" });
  assert.deepEqual(customerJourney(orders.slice(0, 2)), { journeyOrderCount: 2, journeySegment: "acquisition" });
  assert.deepEqual(customerJourney(orders), { journeyOrderCount: 3, journeySegment: "retention" });
  assert.deepEqual(customerJourney([...orders, orders[2]]), { journeyOrderCount: 3, journeySegment: "retention" });
  assert.equal(journeyLabel("acquisition"), "Acquisition Funnel");
  assert.equal(journeyLabel("retention"), "Retention Funnel");
  assert.equal(journeyLabel(null), null);
  assert.equal(orders.every((order) => !countsTowardsRevenue(order.status)), true);
});

test("cancellation or erasure removes the order from the journey; no sales means no funnel", () => {
  const orders = [
    { id: 1, status: "delivered" }, { id: 2, status: "paid" }, { id: 3, status: "pending" },
  ];
  assert.equal(customerJourney(orders).journeySegment, "retention");
  orders[2].status = "cancelled";
  assert.deepEqual(customerJourney(orders), { journeyOrderCount: 2, journeySegment: "acquisition" });
  assert.deepEqual(customerJourney([...orders, { id: 4, status: "pending", personalDataErased: true }]),
    { journeyOrderCount: 2, journeySegment: "acquisition" });
  orders[0].status = "cancelled";
  orders[1].status = "cancelled";
  assert.deepEqual(customerJourney(orders), { journeyOrderCount: 0, journeySegment: null });
});

test("reconciliation groups return visits by normalized checkout email and keeps consent separate", async () => {
  const previousSecret = process.env.CRM_HMAC_SECRET;
  process.env.CRM_HMAC_SECRET = "qa-only-hmac-secret-1234567890123456789";
  const orders = [];
  const customers = [];
  const contexts = [];
  const payload = {
    db: { client: { async execute() { return { rows: [] }; } } },
    async find({ collection, where, page = 1, limit = 100 }) {
      if (collection === "orders") {
        const matches = orders.filter((order) => order.customerEmail === where.customerEmail.equals)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        return { docs: matches.slice((page - 1) * limit, page * limit), hasNextPage: page * limit < matches.length };
      }
      if (collection === "customers") return {
        docs: customers.filter((person) => person.email === where.email.equals),
      };
      throw new Error(`Unexpected collection ${collection}`);
    },
    async create({ collection, data, context }) {
      assert.equal(collection, "customers");
      contexts.push(context);
      const person = { id: customers.length + 1, ...data };
      customers.push(person);
      return person;
    },
    async update({ collection, id, data, context }) {
      assert.equal(collection, "customers");
      contexts.push(context);
      return Object.assign(customers.find((person) => person.id === id), data);
    },
  };
  const addOrder = (id, email, status = "pending") => orders.push({
    id, customerEmail: email, customerName: "Returning Buyer", status, total: 2500,
    createdAt: new Date(Date.parse(at) + id * 60_000).toISOString(), marketingConsent: false,
  });
  try {
    assert.equal(await reconcileCustomer(payload, "NONE@example.com"), null);
    addOrder(1, "buyer@example.com");
    let person = await reconcileCustomer(payload, "  BUYER@EXAMPLE.COM  ");
    assert.equal(person.journeySegment, "acquisition");
    assert.equal(person.journeyOrderCount, 1);
    assert.equal(person.eligibleOrderCount, 0); // placed is not paid
    assert.equal(person.marketingStatus, "unknown");
    assert.equal(contexts.at(-1).crmJourneyReconcile, true);
    addOrder(2, "buyer@example.com", "paid");
    person = await reconcileCustomer(payload, "buyer@example.com");
    assert.equal(person.journeyOrderCount, 2);
    assert.equal(person.eligibleOrderCount, 1);
    addOrder(3, "other@example.com");
    addOrder(4, "buyer@example.com");
    person = await reconcileCustomer(payload, "buyer@example.com");
    assert.equal(person.journeySegment, "retention");
    assert.equal(person.journeyOrderCount, 3);
    assert.equal(contexts.at(-1).skipLoopsContact, true);
    assert.equal(customerSnapshot(person).journeySegment, "retention");
    assert.equal(customers.length, 1);
    assert.equal((await reconcileCustomer(payload, "other@example.com")).journeyOrderCount, 1);
    assert.equal(customers.length, 2);
    orders[3].status = "cancelled";
    person = await reconcileCustomer(payload, "buyer@example.com");
    assert.equal(person.journeySegment, "acquisition");
    assert.equal(person.journeyOrderCount, 2);
    assert.equal(contexts.at(-1).skipLoopsContact, true);
    assert.equal((await reconcileCustomer(payload, "buyer@example.com")).id, person.id);
    assert.equal(customers.length, 2); // retry didn't add a duplicate Person
    person = await reconcileCustomer(payload, "saved-bag@example.com", at);
    assert.equal(person.marketingStatus, "granted"); // saved-bag opt-in is separate
    assert.equal(person.journeySegment, null); // no order yet, not Acquisition
    assert.equal(person.journeyOrderCount, 0);
  } finally {
    if (previousSecret === undefined) delete process.env.CRM_HMAC_SECRET;
    else process.env.CRM_HMAC_SECRET = previousSecret;
  }
});

test("staff cannot hand-edit an automatic funnel; provisioning exposes filterable Twenty fields", async () => {
  const order = { customerEmail: "  Ada@Example.COM  ", orderNumber: "GHN-1" };
  await Orders.hooks.beforeValidate[0]({ data: order });
  assert.equal(order.customerEmail, "ada@example.com");
  const hook = Customers.hooks.beforeChange[0];
  const changed = { journeySegment: "retention", journeyOrderCount: 100 };
  await hook({ data: changed,
    originalDoc: { journeySegment: "acquisition", journeyOrderCount: 1 },
    req: { context: {} } });
  assert.deepEqual(changed, { journeySegment: "acquisition", journeyOrderCount: 1 });
  const source = { journeySegment: "retention", journeyOrderCount: 3 };
  await hook({ data: source,
    originalDoc: { journeySegment: "acquisition", journeyOrderCount: 1 },
    req: { context: { crmJourneyReconcile: true } } });
  assert.equal(source.journeySegment, "retention");
  assert.equal(source.journeyOrderCount, 3);
  assert.equal(PERSON_FIELDS.find((field) => field.name === "ghnJourneySegment")?.type, "TEXT");
  assert.equal(PERSON_FIELDS.find((field) => field.name === "ghnJourneyOrderCount")?.type, "NUMBER");
});
