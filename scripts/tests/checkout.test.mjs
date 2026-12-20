import assert from "node:assert/strict";
import test from "node:test";

import { deliveryChargeFor, formatPrice, FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from "../../src/data/site.ts";
import { bankPaymentInfo, BANK_NOTE, SAMPLE_ACCOUNT_NUMBER } from "../../src/lib/checkout/bank-payment.ts";
import { validateCheckoutCustomer } from "../../src/lib/checkout/customer-details.ts";
import { syncOrderCustomer } from "../../src/collections/Orders.ts";
import { orderSaveErrorLog } from "../../src/lib/checkout/order-save-error.ts";

const customer = {
  name: "  Sita Gurung  ", email: "  SITA@example.com  ", phone: "+977 9812345678",
  city: "Kathmandu", preferredDeliveryLocation: "Home in Baluwatar",
  address: "Baluwatar, Ward 4, House 12", nearbyLandmark: "Next to the park",
  deliveryInstructions: "Call before arrival",
};

test("guest delivery details are validated, normalized and include the requested location and landmark", () => {
  const result = validateCheckoutCustomer(customer);
  assert.equal(result.ok, true);
  assert.deepEqual(result.customer, { ...customer, name: "Sita Gurung", email: "sita@example.com" });
  const withoutOptionals = validateCheckoutCustomer({ ...customer, nearbyLandmark: undefined,
    deliveryInstructions: undefined });
  assert.equal(withoutOptionals.ok, true);
  assert.equal(withoutOptionals.customer.nearbyLandmark, "");
  assert.equal(withoutOptionals.customer.deliveryInstructions, "");
  for (const [override, field] of [
    [{ phone: "" }, "phone"], [{ phone: "12345" }, "phone"],
    [{ phone: "call-me-please" }, "phone"], [{ phone: 9812345678 }, "phone"],
    [{ email: "not-an-email" }, "email"], [{ name: "   " }, "name"],
    [{ city: "" }, "city"], [{ preferredDeliveryLocation: "" }, "preferredDeliveryLocation"],
    [{ address: "" }, "address"], [{ nearbyLandmark: "x".repeat(161) }, "nearbyLandmark"],
    [{ deliveryInstructions: "x".repeat(501) }, "deliveryInstructions"],
  ]) {
    const invalid = validateCheckoutCustomer({ ...customer, ...override });
    assert.equal(invalid.ok, false);
    assert.equal(invalid.field, field);
  }
  assert.equal(validateCheckoutCustomer(null).ok, false);
  assert.equal(validateCheckoutCustomer([customer]).ok, false);
});

test("Rs 1,000 costs Rs 1,150; only product value strictly over Rs 5,000 gets free delivery", () => {
  assert.equal(FREE_SHIPPING_THRESHOLD, 5000);
  assert.equal(SHIPPING_FEE, 150);
  assert.equal(deliveryChargeFor(1000), 150);
  assert.equal(1000 + deliveryChargeFor(1000), 1150);
  assert.equal(formatPrice(1150), "Rs 1,150");
  assert.equal(deliveryChargeFor(4999), 150);
  assert.equal(5000 + deliveryChargeFor(5000), 5150); // exactly Rs 5,000 still pays
  assert.equal(deliveryChargeFor(5001), 0);
  assert.equal(5001 + deliveryChargeFor(5001), 5001);
  // Discount comes *after* the pre-discount product-value shipping decision.
  assert.equal(5001 - 501 + deliveryChargeFor(5001), 4500);
});

test("customer linking shares the order transaction, including the recursive link update", async () => {
  const req = { transactionID: "order-transaction" };
  const calls = [];
  let customer = null;
  let order = {
    id: 11,
    customerName: "Sita Gurung",
    customerEmail: "SITA@example.com",
    phone: "+977 9812345678",
  };

  const record = (operation, options) => {
    calls.push({ operation, collection: options.collection, options });
    // Payload starts an independent transaction when req is omitted. On
    // PostgreSQL that transaction cannot see the outer create's uncommitted
    // order, so the follow-up update fails with Not Found.
    assert.equal(options.req, req, `${operation} must join the active order transaction`);
    assert.equal(options.overrideAccess, true);
  };
  req.payload = {
    find: async (options) => {
      record("find", options);
      assert.equal(options.collection, "customers");
      return { docs: customer ? [customer] : [] };
    },
    create: async (options) => {
      record("create", options);
      assert.equal(options.collection, "customers");
      customer = { id: 73, ...options.data };
      return customer;
    },
    update: async (options) => {
      record("update", options);
      if (options.collection === "customers") {
        customer = { ...customer, ...options.data };
        return customer;
      }
      assert.equal(options.collection, "orders");
      order = { ...order, ...options.data };
      // Exercise the real hook recursion: the second pass sees the linked ID
      // and must stop instead of updating the order forever.
      return syncOrderCustomer({ doc: order, req });
    },
  };

  await syncOrderCustomer({ doc: order, req });
  assert.equal(order.customer, 73);
  assert.deepEqual(customer, {
    id: 73,
    fullName: "Sita Gurung",
    email: "sita@example.com",
    phone: "+977 9812345678",
  });
  assert.deepEqual(calls.map(({ operation, collection }) => `${operation}:${collection}`), [
    "find:customers",
    "create:customers",
    "update:orders",
    "find:customers",
    "update:customers",
  ]);
});

test("order-save diagnostics preserve database metadata but redact customer data and raw payloads", () => {
  const error = Object.assign(
    new Error("Duplicate customer sita@example.com for Sita Gurung"),
    {
      code: "23505",
      status: 503,
      cause: new Error("Address was Baluwatar, Ward 4"),
      data: { customerEmail: "sita@example.com", private: "must not be logged" },
    },
  );
  const log = orderSaveErrorLog(error, [
    "Sita Gurung", "sita@example.com", "+977 9812345678", "Baluwatar, Ward 4",
  ]);
  const serialized = JSON.stringify(log);
  assert.equal(log.name, "Error");
  assert.equal(log.code, "23505");
  assert.equal(log.status, 503);
  assert.equal(log.cause, "Address was [redacted]");
  assert.ok(!serialized.includes("Sita Gurung"));
  assert.ok(!serialized.includes("sita@example.com"));
  assert.ok(!serialized.includes("Baluwatar"));
  assert.ok(!serialized.includes("must not be logged"));
  assert.ok(!Object.hasOwn(log, "data"));
});

test("sample QR/account or missing configuration cannot accept a bank-transfer order", () => {
  const qr = { url: "/api/media/file/test-only-qr.png", mimeType: "image/png" };
  const valid = { paymentQr: qr, bankName: "QA Test Bank", accountName: "QA account",
    accountNumber: "QA-LOCAL-NOT-REAL-5678" };
  assert.deepEqual(bankPaymentInfo(null), { available: false });
  assert.deepEqual(bankPaymentInfo({ ...valid, paymentQr: null }), { available: false });
  assert.deepEqual(bankPaymentInfo({ ...valid, accountNumber: SAMPLE_ACCOUNT_NUMBER }), { available: false });
  assert.deepEqual(bankPaymentInfo({ ...valid, accountNumber: "0123 4567 89012" }), { available: false });
  assert.deepEqual(bankPaymentInfo({ ...valid, paymentQr: { ...qr, mimeType: "image/svg+xml" } }),
    { available: false });
  assert.deepEqual(bankPaymentInfo({ ...valid, paymentQr: { ...qr, url: "https://elsewhere.example/image.png" } }),
    { available: false });
  // Vercel Blob object-storage QR uploads are accepted; other hosts are not.
  const blobQr = bankPaymentInfo({ ...valid, paymentQr: { ...qr, url: "https://abc123.public.blob.vercel-storage.com/qr.png" } });
  assert.equal(blobQr.available, true);
  if (blobQr.available) assert.equal(blobQr.qrImage, "https://abc123.public.blob.vercel-storage.com/qr.png");
  const configured = bankPaymentInfo({ ...valid, bankBranch: "Jhamsikhel, Lalitpur" });
  assert.equal(configured.available, true);
  assert.equal(configured.qrImage, qr.url);
  assert.equal(configured.bankBranch, "");
  assert.equal(configured.note, BANK_NOTE);
});
