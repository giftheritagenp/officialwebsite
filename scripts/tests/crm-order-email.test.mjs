import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { orderReceiptVariables } from "../../src/lib/crm/order-confirmation.ts";
import { ProviderFailure } from "../../src/lib/crm/providers.ts";
import { deliveryDates } from "../../src/lib/delivery-estimate.ts";

const example = {
  orderNumber: "GHN-LOCAL-42", customerName: "Kathmandu Test",
  createdAt: "2026-12-18T18:14:59.000Z", // 23:59 on 18 December in Nepal
  items: [
    { title: "Himalayan Cedar Candle", variant: "One size", price: 1850, quantity: 2 },
    { title: "Gift wrapping", variant: "", price: 300, quantity: 1 },
  ],
  subtotal: 4000, discountCode: "HOLIDAY10", discountAmount: 400,
  shipping: 150, total: 3750, paymentMethod: "cod",
};

test("order confirmation uses saved prices and a Nepal-time 1–2 calendar day window", () => {
  const vars = orderReceiptVariables(example);
  assert.equal(vars.orderNumber, "GHN-LOCAL-42");
  assert.equal(vars.orderDate, "18 December 2026");
  assert.equal(vars.deliveryFrom, "19 December 2026");
  assert.equal(vars.deliveryTo, "20 December 2026");
  assert.deepEqual(vars.items, [
    { name: "Himalayan Cedar Candle", variant: "One size", quantity: 2, unitPrice: "Rs 1,850", lineTotal: "Rs 3,700" },
    { name: "Gift wrapping", variant: "", quantity: 1, unitPrice: "Rs 300", lineTotal: "Rs 300" },
  ]);
  assert.equal(vars.subtotal, "Rs 4,000");
  assert.equal(vars.discountLabel, "Discount (HOLIDAY10)");
  assert.equal(vars.discount, "Rs 400");
  assert.equal(vars.shipping, "Rs 150");
  assert.equal(vars.total, "Rs 3,750");
  assert.match(vars.paymentStatus, /due to the rider/);
  assert.equal(Object.hasOwn(vars, "address"), false);
  assert.equal(Object.hasOwn(vars, "paymentProof"), false);
});

test("Nepal midnight, month and leap-day rollovers never depend on server timezone", () => {
  assert.deepEqual(deliveryDates("2026-12-18T18:15:00.000Z"), {
    ordered: "19 December 2026", from: "20 December 2026", to: "21 December 2026",
  });
  assert.deepEqual(deliveryDates("2026-12-31T18:15:00.000Z"), {
    ordered: "1 January 2027", from: "2 January 2027", to: "3 January 2027",
  });
  assert.deepEqual(deliveryDates("2028-02-28T18:15:00.000Z"), {
    ordered: "29 February 2028", from: "1 March 2028", to: "2 March 2028",
  });
});

test("bank-transfer confirmation does not claim unverified payment is received", () => {
  const pending = orderReceiptVariables({ ...example, paymentMethod: "online", paymentVerified: false });
  assert.equal(pending.paymentMethod, "Bank transfer");
  assert.match(pending.paymentStatus, /not yet verified/);
  assert.equal(orderReceiptVariables({ ...example, paymentMethod: "online", paymentVerified: true }).paymentStatus,
    "Bank transfer verified.");
});

test("checked-in Loops template uses only provided itemized receipt variables", async () => {
  const template = await readFile(new URL("../../emails/order-confirmation/index.mjml", import.meta.url), "utf8");
  const vars = orderReceiptVariables(example);
  assert.match(template, /<loops-array variable="items" variable-type="DATA_VARIABLE">/);
  for (const [, key] of template.matchAll(/\{DATA_VARIABLE:([A-Za-z][A-Za-z0-9]*)\}/g)) {
    assert.ok(Object.hasOwn(vars, key), `Missing template variable: ${key}`);
  }
  for (const [, key] of template.matchAll(/\{DATA_VARIABLE:items\[\]\.([A-Za-z][A-Za-z0-9]*)\}/g)) {
    assert.ok(Object.hasOwn(vars.items[0], key), `Missing array variable: ${key}`);
  }
  assert.doesNotMatch(template, /unsubscribe_link|DATA_VARIABLE:address|DATA_VARIABLE:paymentProof/);
});

test("inconsistent or malformed stored orders block misleading receipts", () => {
  const invalid = [
    { subtotal: 3999 }, { total: 3000 }, { discountAmount: -1 },
    { items: [] }, { items: Array(101).fill(example.items[0]) },
    { items: [{ title: "Broken", price: -10, quantity: 1 }] },
    { paymentMethod: "unknown" }, { createdAt: "bad-date" },
    { customerName: "  " }, { orderNumber: "  " },
  ];
  for (const override of invalid) {
    assert.throws(() => orderReceiptVariables({ ...example, ...override }), (error) => {
      assert.ok(error instanceof ProviderFailure);
      assert.equal(error.code, "BAD_RECEIPT_DATA");
      return true;
    });
  }
});
