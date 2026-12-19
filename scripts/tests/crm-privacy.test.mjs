import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { createClient } from "@libsql/client";
import { twentySyncAttempted } from "../../src/lib/crm/privacy.ts";

test("email-only erasure skips Twenty only if no matching source ID was attempted", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ghn-receipt-privacy-"));
  const client = createClient({ url: `file:${join(dir, "data.db")}` });
  try {
    await client.execute("CREATE TABLE crm_events(kind TEXT, reference_id INTEGER, attempts INTEGER)");
    const payload = { db: { client } };
    await client.execute("INSERT INTO crm_events VALUES('twenty-order', 7, 0)");
    await client.execute("INSERT INTO crm_events VALUES('twenty-customer', 8, 0)");
    assert.equal(await twentySyncAttempted(payload, 8, [7]), false);
    await client.execute("INSERT INTO crm_events VALUES('twenty-order', 9, 1)");
    assert.equal(await twentySyncAttempted(payload, 8, [7]), false);
    await client.execute("INSERT INTO crm_events VALUES('twenty-order', 7, 1)");
    assert.equal(await twentySyncAttempted(payload, 8, [7]), true);
    await client.execute("DELETE FROM crm_events WHERE reference_id=7 AND attempts=1");
    await client.execute("UPDATE crm_events SET attempts=1 WHERE kind='twenty-customer' AND reference_id=8");
    assert.equal(await twentySyncAttempted(payload, 8, [7]), true);
  } finally {
    client.close();
    await rm(dir, { recursive: true, force: true });
  }
});
