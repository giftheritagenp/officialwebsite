import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { unlinkSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { createClient } from "@libsql/client";

import {
  upgradeMediaStorageSchemaPostgres,
  upgradeMediaStorageSchemaSqlite,
} from "../../src/lib/media-storage-schema-upgrade.ts";

test("PostgreSQL upgrade adds only the missing Blob storage columns idempotently", async () => {
  const statements = [];
  const adapter = {
    pool: {
      query: async (sql) => {
        statements.push(sql);
        return { rows: [] };
      },
    },
  };

  await upgradeMediaStorageSchemaPostgres(adapter);
  await upgradeMediaStorageSchemaPostgres(adapter);

  assert.equal(statements.length, 6);
  for (const sql of statements.slice(0, 3)) {
    assert.match(sql, /^ALTER TABLE IF EXISTS /);
    assert.match(sql, /ADD COLUMN IF NOT EXISTS /);
    assert.doesNotMatch(sql, /DROP|NOT NULL|CREATE/i);
  }
  assert.ok(statements[0].includes('"media"') && statements[0].includes('"_objectkey"'));
  assert.ok(statements[1].includes('"payment_proofs"') && statements[1].includes('"_objectkey"'));
  assert.ok(statements[2].includes('"payment_proofs"') && statements[2].includes('"prefix"'));
  assert.ok(statements[2].includes("DEFAULT 'payment-proofs'"));
});

test("PostgreSQL upgrade surfaces pool errors so callers can log and retry", async () => {
  const failure = new Error("lock timeout");
  await assert.rejects(
    upgradeMediaStorageSchemaPostgres({
      pool: { query: async () => Promise.reject(failure) },
    }),
    failure,
  );
});

test("SQLite upgrade backfills pre-Blob tables without touching rows or missing tables", async () => {
  const file = path.join(os.tmpdir(), `blob-schema-test-${randomUUID()}.db`);
  const db = createClient({ url: `file:${file}` });
  try {
    // Minimal pre-Blob shape (storage plugin disabled when schema was pushed).
    await db.execute(`CREATE TABLE media (
      id integer PRIMARY KEY NOT NULL,
      alt text,
      url text,
      filename text
    )`);
    await db.execute(`CREATE TABLE payment_proofs (
      id integer PRIMARY KEY NOT NULL,
      note text,
      url text,
      filename text
    )`);
    await db.execute(`INSERT INTO media (id, alt, url, filename) VALUES (1, 'Keep me', '/api/media/file/a.jpg', 'a.jpg')`);

    // Idempotent across repeated runs.
    await upgradeMediaStorageSchemaSqlite({ client: db });
    await upgradeMediaStorageSchemaSqlite({ client: db });

    const mediaCols = new Map((await db.execute("PRAGMA table_info(media)")).rows.map((r) => [r.name, r]));
    assert.equal(mediaCols.get("_objectkey")?.type, "TEXT");
    assert.ok(!mediaCols.has("prefix"), "media prefix is not added by the un-prefixed media blob config");

    const proofCols = new Map((await db.execute("PRAGMA table_info(payment_proofs)")).rows.map((r) => [r.name, r]));
    assert.equal(proofCols.get("_objectkey")?.type, "TEXT");
    assert.equal(proofCols.get("prefix")?.dflt_value, "'payment-proofs'");

    const saved = await db.execute("SELECT alt, filename, _objectkey FROM media WHERE id = 1");
    assert.equal(saved.rows[0].alt, "Keep me");
    assert.equal(saved.rows[0].filename, "a.jpg");
    assert.equal(saved.rows[0]._objectkey, null);

    // Tables that do not exist yet (uninitialized database) are ignored.
    const emptyFile = path.join(os.tmpdir(), `blob-schema-empty-${randomUUID()}.db`);
    const emptyDb = createClient({ url: `file:${emptyFile}` });
    try {
      await upgradeMediaStorageSchemaSqlite({ client: emptyDb });
    } finally {
      emptyDb.close();
      unlinkSync(emptyFile);
    }
  } finally {
    db.close();
    unlinkSync(file);
  }
});
