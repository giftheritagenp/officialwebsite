import config from "@payload-config";
import { getPayload } from "payload";
import { NextResponse } from "next/server";

import { deliveryChargeFor, FREE_SHIPPING_THRESHOLD, parsePrice, SHIPPING_FEE } from "@/data/site";
import { bankPaymentInfo } from "@/lib/checkout/bank-payment";
import { validateCheckoutCustomer } from "@/lib/checkout/customer-details";
import { orderSaveErrorLog } from "@/lib/checkout/order-save-error";
import { getCmsOnlyProduct } from "@/lib/grouped-catalogue";
import { variantUnitPrice } from "@/lib/variant-price";
import { createReceiptToken } from "@/lib/receipt-token";
import { makeOrderReceipt } from "@/lib/receipts";
import { resolveDiscount } from "@/lib/discounts";

type IncomingItem = { slug: string; size?: string; qty: number };
type PaymentMethod = "online" | "cod";

const MAX_PROOF_BYTES = 8 * 1024 * 1024;
const PROOF_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/pdf",
];

type OrderBody = {
  customer?: unknown;
  items?: IncomingItem[];
  discountCode?: string;
  paymentMethod?: PaymentMethod;
};

/** The form posts multipart when a receipt is attached and JSON otherwise. */
async function readBody(
  request: Request,
): Promise<{ body: OrderBody | null; proof: File | null; problem?: string }> {
  const type = request.headers.get("content-type") ?? "";

  if (!type.includes("multipart/form-data")) {
    return { body: (await request.json().catch(() => null)) as OrderBody | null, proof: null };
  }

  const form = await request.formData().catch(() => null);
  if (!form) return { body: null, proof: null, problem: "Could not read the form." };

  const raw = form.get("payload");
  let body: OrderBody | null = null;
  if (typeof raw === "string") {
    try {
      body = JSON.parse(raw) as OrderBody;
    } catch {
      return { body: null, proof: null, problem: "Could not read the order." };
    }
  }

  const file = form.get("proof");
  return { body, proof: file instanceof File && file.size > 0 ? file : null };
}

/**
 * Places an order. Prices come from the catalogue and the discount is
 * re-validated here — the client's numbers are never trusted.
 *
 * Bank transfers must arrive with a receipt: the file is stored in the private
 * `payment-proofs` collection and linked to the order for staff to check.
 * Cash on delivery needs nothing extra.
 */
export async function POST(request: Request) {
  const { body, proof, problem } = await readBody(request);
  if (problem) return NextResponse.json({ ok: false, message: problem }, { status: 400 });

  if (!body || !Array.isArray(body.items) || body.items.length === 0) {
    return NextResponse.json({ ok: false, message: "Your bag is empty." }, { status: 400 });
  }
  // Bound line items to a reasonable checkout payload size.
  if (body.items.length > 100) {
    return NextResponse.json({ ok: false, message: "Your bag has too many different items." }, { status: 400 });
  }

  if (body.paymentMethod !== "online" && body.paymentMethod !== "cod") {
    return NextResponse.json({ ok: false, message: "Choose bank transfer or cash on delivery." }, { status: 400 });
  }
  const paymentMethod: PaymentMethod = body.paymentMethod;
  const details = validateCheckoutCustomer(body.customer);
  if (!details.ok) return NextResponse.json({ ok: false, message: details.message }, { status: 400 });
  const { name, email, phone, city, preferredDeliveryLocation, address,
    nearbyLandmark, deliveryInstructions } = details.customer;

  const lines = [];
  for (const item of body.items) {
    if (!item || typeof item.slug !== "string" || (item.size != null
      && (typeof item.size !== "string" || item.size.length > 80))) {
      return NextResponse.json({ ok: false, message: "An item in your bag is unavailable." }, { status: 400 });
    }
    // A client-side card snapshot is only for display. Resolve every item
    // and its price from the CMS here, never from localStorage or the POST.
    const cmsProduct = await getCmsOnlyProduct(item.slug);
    const product = cmsProduct?.product;
    const qty = Math.floor(Number(item.qty));
    if (!product || !Number.isFinite(qty) || qty < 1 || qty > 20) {
      return NextResponse.json({ ok: false, message: "An item in your bag is unavailable." }, { status: 400 });
    }
    // Each size may carry its own CMS price; a variant without one (or an
    // unknown/legacy size) falls back to the product's base price.
    lines.push({
      slug: product.slug,
      title: product.name,
      variant: item.size ?? "",
      price: variantUnitPrice(parsePrice(product.price), cmsProduct?.detail.variants, item.size),
      quantity: qty,
    });
  }

  if (paymentMethod === "online") {
    if (!proof) {
      return NextResponse.json(
        { ok: false, message: "Attach a photo or PDF of your payment receipt to continue." },
        { status: 400 },
      );
    }
    if (!PROOF_TYPES.includes(proof.type)) {
      return NextResponse.json(
        { ok: false, message: "Receipts must be an image (JPG, PNG, WEBP, HEIC) or a PDF." },
        { status: 400 },
      );
    }
    if (proof.size > MAX_PROOF_BYTES) {
      return NextResponse.json({ ok: false, message: "That file is larger than 8 MB." }, { status: 400 });
    }
  }

  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const discount = body.discountCode
    ? await resolveDiscount(body.discountCode, subtotal)
    : { ok: false, amount: 0, code: "", label: "", message: "" };
  if (body.discountCode && !discount.ok) {
    return NextResponse.json({ ok: false, message: discount.message }, { status: 400 });
  }

  const shipping = deliveryChargeFor(subtotal);
  const total = Math.max(0, subtotal - discount.amount) + shipping;

  try {
    const payload = await getPayload({ config });
    if (paymentMethod === "online") {
      const settings = await payload.findGlobal({ slug: "store-settings", depth: 1 });
      if (!bankPaymentInfo(settings).available) {
        return NextResponse.json({ ok: false,
          message: "Bank transfer is not available right now. Choose cash on delivery." }, { status: 503 });
      }
    }

    let proofId: number | undefined;
    if (paymentMethod === "online" && proof) {
      const buffer = Buffer.from(await proof.arrayBuffer());
      const uploaded = await payload.create({
        collection: "payment-proofs",
        data: { note: `Order receipt from ${email}` },
        file: {
          data: buffer,
          mimetype: proof.type,
          name: proof.name || `receipt-${Date.now()}.bin`,
          size: buffer.length,
        },
      });
      proofId = uploaded.id as number;
    }

    // Only this validated server route can create a guest order; the public
    // Payload REST endpoint is staff-only and never accepts anonymous writes.
    const order = await payload.create({
      collection: "orders",
      overrideAccess: true,
      data: {
        customerName: name,
        customerEmail: email,
        phone, city, preferredDeliveryLocation, address, nearbyLandmark, deliveryInstructions,
        items: lines.map((line) => ({
          title: line.title,
          variant: line.variant,
          price: line.price,
          quantity: line.quantity,
        })),
        subtotal,
        discountCode: discount.ok ? discount.code : "",
        discountAmount: discount.amount,
        shipping,
        total,
        paymentMethod,
        paymentProof: proofId,
        paymentVerified: false,
        status: "pending",
      },
    });

    // keep the redemption count honest for usage limits
    if (discount.ok) {
      const found = await payload.find({
        collection: "discounts",
        where: { code: { equals: discount.code } },
        limit: 1,
      });
      const doc = found.docs[0];
      if (doc) {
        await payload.update({
          collection: "discounts",
          id: doc.id,
          data: { usageCount: (doc.usageCount ?? 0) + 1 },
        });
      }
    }

    const receipt = makeOrderReceipt({
      orderNumber: order.orderNumber,
      createdAt: order.createdAt,
      customerName: name,
      customerEmail: email,
      phone,
      city,
      preferredDeliveryLocation,
      address,
      nearbyLandmark,
      deliveryInstructions,
      items: lines.map((line) => ({
        title: line.title,
        variant: line.variant,
        price: line.price,
        quantity: line.quantity,
      })),
      subtotal,
      discountCode: discount.ok ? discount.code : "",
      discountAmount: discount.amount,
      shipping,
      total,
      paymentMethod,
      paymentVerified: false,
      status: "pending",
    });
    const receiptToken = createReceiptToken(order.id, receipt.orderNumber, payload.secret);

    return NextResponse.json({
      ok: true,
      // Keep the original fields for existing consumers, and add the complete
      // receipt for the confirmation screen and its private PDF download.
      orderNumber: receipt.orderNumber,
      estimatedDelivery: receipt.estimatedDelivery,
      total: receipt.total,
      subtotal: receipt.subtotal,
      discount: receipt.discountAmount,
      shipping: receipt.shipping,
      paymentMethod: receipt.paymentMethod,
      receipt: { ...receipt, receiptToken },
      message:
        paymentMethod === "cod"
          ? `Keep Rs ${total.toLocaleString("en-IN")} ready at your delivery location.`
          : "We will confirm your transfer before dispatch.",
    });
  } catch (error) {
    // Keep the public response generic, but retain enough sanitized server-side
    // detail to diagnose the failure. Never log Payload's raw error object.
    console.error("[checkout] Order could not be saved", orderSaveErrorLog(error, [
      name, email, phone, city, preferredDeliveryLocation, address,
      nearbyLandmark, deliveryInstructions, proof?.name,
    ]));
    return NextResponse.json(
      { ok: false, message: "We could not save your order. Please try again." },
      { status: 503 },
    );
  }
}

/** Exposed so the checkout page can show the same numbers the API uses. */
export async function GET() {
  return NextResponse.json({
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    shippingFee: SHIPPING_FEE,
  });
}
