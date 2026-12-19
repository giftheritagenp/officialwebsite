import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { createClient } from "@libsql/client";
import { Customers } from "../../src/collections/Customers.ts";
import { CONSENT_VERSION, countsTowardsRevenue, nextMarketingStatus, normalizedEmail } from "../../src/lib/crm/consent.ts";
import { preserveCrmBookkeepingTables } from "../../src/lib/crm/raw-schema.ts";
import { upgradeCrmSchema } from "../../src/lib/crm/schema-upgrade.ts";

test("affirmative consent only, sticky provider opt-outs, and revenue status", () => {
  assert.equal(normalizedEmail("  Ada@Example.COM  "), "ada@example.com");
  assert.equal(nextMarketingStatus("unknown", false), "unknown");
  assert.equal(nextMarketingStatus("unknown", true), "granted");
  assert.equal(nextMarketingStatus("unsubscribed", true), "unsubscribed");
  assert.equal(nextMarketingStatus("bounced", true), "bounced");
  assert.equal(nextMarketingStatus("suppressed", true), "suppressed");
  assert.equal(countsTowardsRevenue("pending"), false);
  assert.equal(countsTowardsRevenue("cancelled"), false);
  assert.equal(countsTowardsRevenue("paid"), true);
  assert.equal(countsTowardsRevenue("delivered"), true);
  assert.match(CONSENT_VERSION, /^checkout-/);
});

test("admin edits cannot downgrade unsubscribe, bounce, or spam suppression", async () => {
  const beforeChange = Customers.hooks.beforeChange[0];
  const changed = async (previous, next, verifiedReconsent = false) => {
    const data = { marketingStatus: next };
    await beforeChange({ data, originalDoc: { marketingStatus: previous },
      req: { context: verifiedReconsent ? { verifiedReconsent: true } : {} } });
    return data.marketingStatus;
  };
  assert.equal(await changed("suppressed", "bounced"), "suppressed");
  assert.equal(await changed("bounced", "unsubscribed"), "bounced");
  assert.equal(await changed("unsubscribed", "granted"), "unsubscribed");
  assert.equal(await changed("granted", "suppressed"), "suppressed");
  assert.equal(await changed("unsubscribed", "granted", true), "granted");
});

test("dev Drizzle schema includes private receipt and erasure tables (no destructive restart push)", () => {
  const result = preserveCrmBookkeepingTables({ schema: { tables: {}, relations: {} } });
  assert.ok(result.tables.crm_webhook_receipts);
  assert.ok(result.tables.crm_erased_contacts);
});

test("additive SQLite upgrade keeps existing orders and can safely rerun", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ghn-crm-schema-"));
  const client = createClient({ url: `file:${join(dir, "fixture.db")}` });
  try {
    await client.execute("CREATE TABLE orders (id integer PRIMARY KEY, order_number text)");
    await client.execute("INSERT INTO orders(id, order_number) VALUES (7, 'EXISTING-7')");
    await client.execute("CREATE TABLE payload_locked_documents_rels (id integer PRIMARY KEY, parent_id integer)");
    await upgradeCrmSchema({ client });
    await upgradeCrmSchema({ client });
    const order = await client.execute("SELECT order_number, customer_id, marketing_consent FROM orders WHERE id = 7");
    assert.equal(order.rows[0].order_number, "EXISTING-7");
    assert.equal(order.rows[0].marketing_consent, 0);
    const erased = await client.execute("SELECT personal_data_erased,preferred_delivery_location,nearby_landmark,delivery_instructions FROM orders WHERE id=7");
    assert.equal(erased.rows[0].personal_data_erased, 0);
    assert.equal(erased.rows[0].preferred_delivery_location, null); // historical orders remain intact
    assert.equal(erased.rows[0].nearby_landmark, null);
    assert.equal(erased.rows[0].delivery_instructions, null);
    assert.ok((await client.execute("SELECT name FROM sqlite_master WHERE name='crm_erased_contacts'")).rows.length);
    await client.execute("INSERT INTO customers (email, marketing_status) VALUES ('ada@example.com', 'granted')");
    const duplicate = client.execute("INSERT INTO customers (email) VALUES ('ada@example.com')");
    await assert.rejects(duplicate, /UNIQUE constraint failed/);
    const locks = await client.execute("PRAGMA table_info('payload_locked_documents_rels')");
    assert.ok(locks.rows.some((row) => row.name === "crm_events_id"));
    const jobs = await client.execute("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'payload_jobs%'");
    assert.deepEqual(jobs.rows.map((row) => row.name).sort(), ["payload_jobs", "payload_jobs_log", "payload_jobs_stats"]);
  } finally {
    client.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test("upgrading existing buyers classifies their journeys once without queuing marketing", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ghn-journey-upgrade-"));
  const client = createClient({ url: `file:${join(dir, "fixture.db")}` });
  try {
    await client.execute(`CREATE TABLE orders (
      id integer PRIMARY KEY, order_number text, customer_email text, status text, personal_data_erased integer
    )`);
    await client.execute(`CREATE TABLE customers (
      id integer PRIMARY KEY, email text, full_name text, marketing_status text,
      eligible_order_count numeric, lifetime_value_npr numeric, updated_at text, created_at text
    )`);
    await client.execute("CREATE TABLE payload_locked_documents_rels (id integer PRIMARY KEY, parent_id integer)");
    for (const [id, email, status] of [
      [1, "  ADA@example.com ", "pending"], [2, "ada@example.com", "paid"],
      [3, "ada@example.com", "pending"], [4, "ada@example.com", "cancelled"],
      [5, "bee@example.com", "cancelled"], [6, "cee@example.com", "pending"],
      [7, "cee@example.com", "delivered"],
    ]) {
      await client.execute({ sql: "INSERT INTO orders(id,order_number,customer_email,status,personal_data_erased) VALUES(?,?,?,?,0)",
        args: [id, `OLD-${id}`, email, status] });
    }
    await client.execute("INSERT INTO orders(id,order_number,customer_email,status,personal_data_erased) VALUES(8,'ERASED','ada@example.com','paid',1)");
    for (const [id, email] of [[21, "ada@example.com"], [22, "bee@example.com"],
      [23, "cee@example.com"], [24, "lead@example.com"]]) {
      await client.execute({ sql: "INSERT INTO customers(id,email,full_name,marketing_status,updated_at,created_at) VALUES(?,?,?,'unknown','2026-01-01','2026-01-01')",
        args: [id, email, `Person ${id}`] });
    }
    await upgradeCrmSchema({ client });
    await upgradeCrmSchema({ client });
    const people = (await client.execute("SELECT id,full_name,journey_segment,journey_order_count FROM customers ORDER BY id")).rows;
    assert.deepEqual(people.map((row) => [row.journey_segment, row.journey_order_count]), [
      ["retention", 3], [null, 0], ["acquisition", 2], [null, 0],
    ]);
    assert.equal(people[0].full_name, "Person 21");
    assert.equal((await client.execute("SELECT customer_email FROM orders WHERE id=1")).rows[0].customer_email,
      "ada@example.com");
    assert.ok((await client.execute("PRAGMA index_list('orders')")).rows.some((idx) => idx.name === "orders_customer_email_idx"));
    const outbox = (await client.execute("SELECT kind,event_key FROM crm_events ORDER BY reference_id")).rows;
    assert.equal(outbox.length, 4);
    assert.ok(outbox.every((row) => row.kind === "twenty-customer" && row.event_key.startsWith("twenty:journey:v1:")));
    assert.equal((await client.execute("SELECT count(*) AS n FROM orders")).rows[0].n, 8);
  } finally {
    client.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test("migration refuses to merge case-insensitive duplicate customer identities", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ghn-journey-identity-collision-"));
  const client = createClient({ url: `file:${join(dir, "fixture.db")}` });
  try {
    await client.execute("CREATE TABLE orders (id integer PRIMARY KEY, order_number text, customer_email text, status text, personal_data_erased integer)");
    await client.execute("CREATE TABLE customers (id integer PRIMARY KEY, email text, updated_at text, created_at text)");
    await client.execute("CREATE TABLE payload_locked_documents_rels (id integer PRIMARY KEY, parent_id integer)");
    await client.execute("INSERT INTO customers (id,email) VALUES (1,'BUYER@example.com'),(2,'buyer@example.com')");
    await client.execute("INSERT INTO orders (id,order_number,customer_email,status) VALUES (1,'OLD-1','BUYER@example.com','pending')");
    await assert.rejects(upgradeCrmSchema({ client }), /customer emails collide/);
    assert.equal((await client.execute("SELECT customer_email FROM orders WHERE id=1")).rows[0].customer_email,
      "BUYER@example.com");
    assert.equal((await client.execute("SELECT name FROM sqlite_master WHERE name='crm_events'")).rows.length, 0);
  } finally {
    client.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test("an empty/non-CMS SQLite database is not treated as an existing site", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ghn-crm-empty-"));
  const client = createClient({ url: `file:${join(dir, "fixture.db")}` });
  try {
    await assert.rejects(upgradeCrmSchema({ client }), /existing Payload database/);
  } finally {
    client.close();
    await rm(dir, { recursive: true, force: true });
  }
});
