import assert from "node:assert/strict";
import test from "node:test";

import { PDFDocument } from "pdf-lib";

import { deliveryChargeFor, formatPrice, FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from "../../src/data/site.ts";
import { bankPaymentInfo, BANK_NOTE, SAMPLE_ACCOUNT_NUMBER } from "../../src/lib/checkout/bank-payment.ts";
import { validateCheckoutCustomer } from "../../src/lib/checkout/customer-details.ts";
import { syncOrderCustomer } from "../../src/collections/Orders.ts";
import { lineUnitPrice } from "../../src/lib/cart.tsx";
import { orderSaveErrorLog } from "../../src/lib/checkout/order-save-error.ts";
import { createReceiptPdf } from "../../src/lib/receipt-pdf.ts";
import { createReceiptToken, verifyReceiptToken } from "../../src/lib/receipt-token.ts";
import { makeOrderReceipt } from "../../src/lib/receipts.ts";
import { hasVariantPricing, lowestUnitPrice, unitPriceRange, variantUnitPrice } from "../../src/lib/variant-price.ts";

const customer = {
  name: "  Sita Gurung  ", email: "  SITA@example.com  ", phone: "+977 9812345678",
  city: "Kathmandu", preferredDeliveryLocation: "Home in Baluwatar",
  address: "Baluwatar, Ward 4, House 12", nearbyLandmark: "Next to the park",
  deliveryInstructions: "Call before arrival",
};

const receiptInput = {
  orderNumber: "GHN-TEST01", createdAt: "2026-12-29T10:00:00.000Z",
  customerName: "Sita नेपाल", customerEmail: "sita@example.com", phone: "+977 9812345678",
  city: "Kathmandu", preferredDeliveryLocation: "Home in Baluwatar",
  address: "Baluwatar, Ward 4, House 12", nearbyLandmark: "Next to the park",
  deliveryInstructions: "Call before arrival",
  items: [{ title: "Hand-poured candle", variant: "Medium", price: 1850, quantity: 2 }],
  subtotal: 3700, discountCode: "GIFT", discountAmount: 370, shipping: 150, total: 3480,
  paymentMethod: "online", paymentVerified: false, status: "pending",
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

test("order receipts use the saved snapshot and Nepal delivery dates", () => {
  const receipt = makeOrderReceipt(receiptInput);
  assert.equal(receipt.orderNumber, "GHN-TEST01");
  assert.equal(receipt.orderDate, "29 December 2026");
  assert.equal(receipt.estimatedDelivery.from, "30 December 2026");
  assert.equal(receipt.estimatedDelivery.to, "31 December 2026");
  assert.equal(receipt.items[0].title, "Hand-poured candle");
  assert.equal(receipt.total, 3480);
  assert.equal(receipt.customerName, "Sita नेपाल");
});

test("receipt capabilities reject a changed order or a different signing secret", () => {
  const token = createReceiptToken(42, "GHN-TEST01", "test-secret");
  assert.deepEqual(verifyReceiptToken(token, "test-secret"), {
    orderId: "42", orderNumber: "GHN-TEST01",
  });
  assert.equal(verifyReceiptToken(token, "another-secret"), null);
  const [body, signature] = token.split(".");
  const changed = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  changed.orderNumber = "GHN-OTHER";
  const changedBody = Buffer.from(JSON.stringify(changed)).toString("base64url");
  assert.equal(verifyReceiptToken(`${changedBody}.${signature}`, "test-secret"), null);
  assert.equal(verifyReceiptToken("not-a-token", "test-secret"), null);
});

test("receipt PDFs are valid, Unicode-capable and paginate long orders", async () => {
  const receipt = makeOrderReceipt(receiptInput);
  const pdf = await createReceiptPdf(receipt);
  const document = await PDFDocument.load(pdf);
  assert.equal(document.getPageCount(), 1);
  assert.equal(document.getTitle(), "Order receipt GHN-TEST01");
  const fontObjects = [...document.context.enumerateIndirectObjects()]
    .map(([, object]) => object.toString()).join("\n");
  assert.match(fontObjects, /GeistMono-Regular/);
  assert.match(fontObjects, /GeistMono-Bold/);
  assert.match(fontObjects, /NotoSansDevanagari/);

  const longOrder = makeOrderReceipt({
    ...receiptInput,
    address: "A very long delivery address ".repeat(20),
    items: Array.from({ length: 40 }, (_, index) => ({
      title: `Gift item ${index + 1}`, variant: "Medium", price: 1000, quantity: 1,
    })),
  });
  const longPdf = await createReceiptPdf(longOrder);
  const longDocument = await PDFDocument.load(longPdf);
  assert.ok(longDocument.getPageCount() > 1);
});

test("a variant price is charged for the chosen size and the base price is the fallback", () => {
  const variants = [
    { name: "Small", price: 2500 },
    { name: "Medium", price: 3200 },
    { name: "Large", price: null },
  ];
  assert.equal(variantUnitPrice(2500, variants, "Medium"), 3200);
  assert.equal(variantUnitPrice(2500, variants, "Large"), 2500); // empty price inherits base
  assert.equal(variantUnitPrice(2500, variants, "medium"), 3200); // legacy cart casing
  assert.equal(variantUnitPrice(2500, variants, "Gift box"), 2500); // unknown size -> base
  assert.equal(variantUnitPrice(2500, variants, ""), 2500);
  assert.equal(variantUnitPrice(2500, [], "Medium"), 2500);
  assert.equal(variantUnitPrice(2500, null, "Medium"), 2500);
  // Zero and nonsense variant prices are never free gifts.
  assert.equal(variantUnitPrice(2500, [{ name: "Small", price: 0 }], "Small"), 2500);
  assert.equal(variantUnitPrice(2500, [{ name: "Small", price: Number.NaN }], "Small"), 2500);
  // A product with no base price still sells its priced variants.
  assert.equal(variantUnitPrice(0, [{ name: "Small", price: 900 }], "Small"), 900);
});

test("the headline offer is the lowest chargeable price and only priced variants are flagged", () => {
  assert.equal(lowestUnitPrice(2500, [{ name: "Small", price: 2500 }, { name: "Large", price: 4500 }]), 2500);
  assert.equal(lowestUnitPrice(3000, [{ name: "Small", price: 2500 }]), 2500);
  assert.equal(lowestUnitPrice(2500, []), 2500);
  assert.equal(lowestUnitPrice(2500, null), 2500);
  assert.equal(lowestUnitPrice(0, []), 0);
  assert.equal(hasVariantPricing([{ name: "Small", price: null }]), false);
  assert.equal(hasVariantPricing([{ name: "Small", price: 2500 }]), true);
  assert.equal(hasVariantPricing([]), false);
  // "From Rs …" appears exactly when the chargeable prices differ.
  assert.deepEqual(unitPriceRange(2500, [{ name: "S", price: 2500 }, { name: "L", price: 4500 }]), { lowest: 2500, highest: 4500 });
  assert.deepEqual(unitPriceRange(2500, [{ name: "S", price: 2500 }]), { lowest: 2500, highest: 2500 });
  assert.deepEqual(unitPriceRange(2500, null), { lowest: 2500, highest: 2500 });
  assert.deepEqual(unitPriceRange(0, []), { lowest: 0, highest: 0 });
  // Every variant keeps a usable price: a variant without the standard shipping
  // fee is still charged its own amount or the base price, never nothing.
  const variants = [{ name: "Small", price: 2500 }, { name: "Medium", price: null }];
  assert.ok(variantUnitPrice(2000, variants, "Small") > 0);
  assert.ok(variantUnitPrice(2000, variants, "Medium") > 0);
});

test("bag lines carry the chosen size's price and old saved bags keep working", () => {
  const product = { slug: "candle", name: "Candle", category: "Candles", price: "Rs 2,500", img: "/x.png", imgHover: "/x.png" };
  assert.equal(lineUnitPrice({ slug: "candle", size: "Large", qty: 2, unitPrice: 4500, product }), 4500);
  // Bags saved before per-size prices existed have no unitPrice.
  assert.equal(lineUnitPrice({ slug: "candle", size: "Medium", qty: 1, product }), 2500);
  assert.equal(lineUnitPrice({ slug: "candle", size: "Medium", qty: 1, product: undefined }), 0);
  // A tampered/nonsense value falls back instead of zeroing the line.
  assert.equal(lineUnitPrice({ slug: "candle", size: "Small", qty: 1, unitPrice: Number.NaN, product }), 2500);
  assert.equal(lineUnitPrice({ slug: "candle", size: "Small", qty: 1, unitPrice: -100, product }), 2500);
});
