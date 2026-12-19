#!/usr/bin/env node
/** Idempotent Twenty v2.74.0 Metadata REST provisioning. Run with a short-lived
 * Data model key, then use a separate Core-only key for the storefront worker.
 * No requests are made without an explicit --apply. */
import nextEnv from "@next/env";
import {
  ORDER_FIELDS, ORDER_OBJECT, ORDER_RELATION, PERSON_FIELDS,
} from "../src/lib/crm/twenty-schema.ts";

nextEnv.loadEnvConfig(process.cwd());

const apply = process.argv.includes("--apply");
console.log(`Twenty schema ${apply ? "apply" : "preview"} for ${ORDER_OBJECT.namePlural} and People.`);
console.log(`People: ${PERSON_FIELDS.map((f) => f.name).join(", ")}`);
console.log(`Orders: ${ORDER_FIELDS.map((f) => f.name).join(", ")}, ${ORDER_RELATION.name} relation`);
if (!apply) {
  console.log("No changes made. Pass --apply after reviewing the live workspace and backing it up.");
  process.exit(0);
}

const key = process.env.TWENTY_PROVISION_KEY;
const rawUrl = process.env.TWENTY_URL;
if (!key || !rawUrl) throw new Error("Set server-only TWENTY_URL and TWENTY_PROVISION_KEY (Data model role).");
const base = new URL(rawUrl);
if (base.protocol !== "https:" && !(base.protocol === "http:" && ["localhost", "127.0.0.1"].includes(base.hostname))) {
  throw new Error("Twenty URL must use HTTPS (HTTP only allowed on loopback).");
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function request(method, path, body) {
  const url = new URL(`/rest/${path}`, base);
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(12000),
    });
    if (res.status === 429 || res.status >= 500) {
      if (attempt < 3) {
        const retry = Number(res.headers.get("retry-after"));
        await delay(Number.isFinite(retry) && retry > 0 ? Math.min(retry * 1000, 30000) : 1500 * 2 ** attempt);
        continue;
      }
    }
    if (!res.ok) throw new Error(`Twenty metadata ${method} ${path.split("?")[0]} returned HTTP ${res.status}; inspect the private API playground (response not logged).`);
    return res.json();
  }
  throw new Error("Twenty metadata unavailable after retries.");
}

function unwrapList(body, plural) {
  const items = Array.isArray(body?.data) ? body.data : body?.data?.[plural];
  if (!Array.isArray(items)) throw new Error(`Unexpected Twenty metadata ${plural} list format.`);
  return { items, pageInfo: body.pageInfo };
}
async function list(plural) {
  const all = [];
  let cursor;
  do {
    const query = cursor ? `?limit=200&starting_after=${encodeURIComponent(cursor)}` : "?limit=200";
    const { items, pageInfo } = unwrapList(await request("GET", `metadata/${plural}${query}`), plural);
    all.push(...items);
    if (pageInfo?.hasNextPage && !pageInfo.endCursor) throw new Error(`Invalid Twenty ${plural} cursor.`);
    cursor = pageInfo?.hasNextPage ? pageInfo.endCursor : undefined;
  } while (cursor);
  return all;
}
function unwrapItem(body, legacyKey) {
  const value = body?.data?.[legacyKey] ?? body?.data ?? body;
  if (typeof value?.id !== "string") throw new Error(`Unexpected Twenty metadata ${legacyKey} response.`);
  return value;
}

const objects = await list("objects");
const person = objects.find((o) => o.nameSingular === "person");
if (!person?.id) throw new Error("Twenty Person object missing; check workspace permissions.");
let order = objects.find((o) => o.nameSingular === ORDER_OBJECT.nameSingular);
if (!order) {
  order = unwrapItem(await request("POST", "metadata/objects", ORDER_OBJECT), "createOneObject");
  console.log(`Created ${ORDER_OBJECT.nameSingular} object.`);
} else if (order.namePlural !== ORDER_OBJECT.namePlural || order.isCustom !== true) {
  throw new Error("Existing giftOrder object does not match the expected custom schema; stop for manual review.");
}

// Metadata REST lists may be paginated and use one of two official envelope
// shapes depending on a workspace feature flag; both are handled above.
const fields = await list("fields");
async function ensureField(parent, field) {
  const existing = fields.find((f) => f.objectMetadataId === parent.id && f.name === field.name);
  if (existing) {
    if (existing.type !== field.type || existing.isCustom !== true || (field.isUnique && existing.isUnique !== true)) {
      throw new Error(`${parent.nameSingular}.${field.name} has incompatible type/uniqueness; migrate manually.`);
    }
    return;
  }
  const created = unwrapItem(await request("POST", "metadata/fields", {
    objectMetadataId: parent.id, name: field.name, label: field.label,
    type: field.type, isNullable: true, ...(field.isUnique ? { isUnique: true } : {}),
  }), "createOneField");
  fields.push(created);
  console.log(`Created ${parent.nameSingular}.${field.name}.`);
}
for (const field of PERSON_FIELDS) await ensureField(person, field);
for (const field of ORDER_FIELDS) await ensureField(order, field);
const relation = fields.find((f) => f.objectMetadataId === order.id && f.name === ORDER_RELATION.name);
if (!relation) {
  await request("POST", "metadata/fields", {
    objectMetadataId: order.id,
    name: ORDER_RELATION.name,
    label: ORDER_RELATION.label,
    type: ORDER_RELATION.type,
    isNullable: true,
    relationCreationPayload: {
      type: ORDER_RELATION.relationType,
      targetObjectMetadataId: person.id,
      targetFieldLabel: ORDER_RELATION.targetFieldLabel,
      targetFieldIcon: ORDER_RELATION.targetFieldIcon,
    },
  });
  console.log("Created Gift Order → Person relation.");
} else if (relation.type !== "RELATION" || relation.isCustom !== true) {
  throw new Error("Existing giftOrder.ghnCustomer is not a custom relation; inspect the data model.");
}
console.log("Twenty metadata ready. Verify the relation/unique fields and configure saved views and roles in Twenty.");
