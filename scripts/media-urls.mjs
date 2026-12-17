#!/usr/bin/env node
/**
 * Rewrites absolute upload URLs to site-relative ones.
 *
 * Payload stores the URL it generates at upload time. If the app was seeded
 * behind `http://localhost:3000`, those absolute URLs break on any other host
 * (preview domains, staging, production). Run this once after changing
 * `serverURL`; new uploads are already relative.
 *
 * Usage: node scripts/media-urls.mjs [oldOrigin]
 */
import { createClient } from "@libsql/client";

const origin = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const db = createClient({ url: process.env.DATABASE_URI ?? "file:./payload.db" });

const columns = [
  "url",
  "thumbnail_u_r_l",
  "sizes_thumbnail_url",
  "sizes_card_url",
  "sizes_wide_url",
];

let total = 0;
for (const column of columns) {
  const result = await db.execute({
    sql: `update media set ${column} = replace(${column}, ?, '') where ${column} like ?`,
    args: [origin, `${origin}%`],
  });
  total += result.rowsAffected ?? 0;
}

const sample = await db.execute("select url from media limit 1");
console.log(`${total} url(s) rewritten; sample:`, sample.rows[0]?.url);
