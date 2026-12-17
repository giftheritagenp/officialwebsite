import config from "@payload-config";
import { getPayload } from "payload";
import { NextResponse } from "next/server";

import { SHIPPING_FEE, FREE_SHIPPING_THRESHOLD, getProduct, parsePrice } from "@/data/site";
import { resolveDiscount } from "@/lib/discounts";

type IncomingItem = { slug: string; size?: string; qty: number };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Places an order. Prices are looked up from the catalogue and the discount is
 * re-validated here — the client's numbers are never trusted.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    customer?: { name?: string; email?: string; phone?: string; city?: string; address?: string };
    items?: IncomingItem[];
    discountCode?: string;
  } | null;

  if (!body?.customer || !Array.isArray(body.items) || body.items.length === 0) {
    return NextResponse.json({ ok: false, message: "Your bag is empty." }, { status: 400 });
  }

  const { name = "", email = "", phone = "", city = "", address = "" } = body.customer;
  if (!name.trim() || !EMAIL.test(email) || !city.trim() || !address.trim()) {
    return NextResponse.json(
      { ok: false, message: "Name, a valid email, city and address are required." },
      { status: 400 },
    );
  }

  const lines = [];
  for (const item of body.items) {
    const product = getProduct(item.slug);
    const qty = Math.floor(Number(item.qty));
    if (!product || !Number.isFinite(qty) || qty < 1 || qty > 20) {
      return NextResponse.json({ ok: false, message: "An item in your bag is unavailable." }, { status: 400 });
    }
    lines.push({
      slug: product.slug,
      title: product.name,
      variant: item.size ?? "",
      price: parsePrice(product.price),
      quantity: qty,
    });
  }

  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const discount = body.discountCode
    ? await resolveDiscount(body.discountCode, subtotal)
    : { ok: false, amount: 0, code: "", label: "", message: "" };
  if (body.discountCode && !discount.ok) {
    return NextResponse.json({ ok: false, message: discount.message }, { status: 400 });
  }

  const shipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const total = Math.max(0, subtotal - discount.amount) + shipping;

  try {
    const payload = await getPayload({ config });

    const order = await payload.create({
      collection: "orders",
      data: {
        customerName: name.trim(),
        customerEmail: email.trim().toLowerCase(),
        phone: phone.trim(),
        city: city.trim(),
        address: address.trim(),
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

    return NextResponse.json({
      ok: true,
      orderNumber: order.orderNumber,
      total,
      subtotal,
      discount: discount.amount,
      shipping,
    });
  } catch (error) {
    console.error("[checkout] order could not be saved:", error);
    return NextResponse.json(
      { ok: false, message: "We could not save your order. Please try again." },
      { status: 503 },
    );
  }
}

/** Exposed so the checkout page can show the same shipping numbers the API uses. */
export async function GET() {
  return NextResponse.json({ freeShippingThreshold: FREE_SHIPPING_THRESHOLD, shippingFee: SHIPPING_FEE });
}
