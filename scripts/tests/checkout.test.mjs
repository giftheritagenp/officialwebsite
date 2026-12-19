import assert from "node:assert/strict";
import test from "node:test";

import { deliveryChargeFor, formatPrice, FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from "../../src/data/site.ts";
import { bankPaymentInfo, BANK_NOTE, SAMPLE_ACCOUNT_NUMBER } from "../../src/lib/checkout/bank-payment.ts";
import { erasedCheckoutDelivery, validateCheckoutCustomer } from "../../src/lib/checkout/customer-details.ts";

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

test("privacy erasure clears every saved guest delivery field, including landmark and instructions", () => {
  const deliveryKeys = Object.keys(customer).filter((key) => key !== "name" && key !== "email");
  assert.deepEqual(Object.keys(erasedCheckoutDelivery).sort(), deliveryKeys.sort());
  assert.ok(Object.values(erasedCheckoutDelivery).every((value) => value === ""));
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
  const configured = bankPaymentInfo({ ...valid, bankBranch: "Jhamsikhel, Lalitpur" });
  assert.equal(configured.available, true);
  assert.equal(configured.qrImage, qr.url);
  assert.equal(configured.bankBranch, "");
  assert.equal(configured.note, BANK_NOTE);
});
