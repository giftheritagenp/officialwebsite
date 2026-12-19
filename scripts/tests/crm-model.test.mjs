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
    const erased = await client.execute("SELECT personal_data_erased FROM orders WHERE id=7");
    assert.equal(erased.rows[0].personal_data_erased, 0);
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
