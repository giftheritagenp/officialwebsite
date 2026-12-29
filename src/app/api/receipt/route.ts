import config from "@payload-config";
import { getPayload } from "payload";

import { createReceiptPdf } from "@/lib/receipt-pdf";
import { verifyReceiptToken } from "@/lib/receipt-token";
import { makeOrderReceipt, type OrderReceiptInput } from "@/lib/receipts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_HEADERS = {
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
};

function notFound() {
  return new Response("Receipt not found.", {
    status: 404,
    headers: { ...PRIVATE_HEADERS, "content-type": "text/plain; charset=utf-8" },
  });
}

/** Download a customer's order receipt only with its signed bearer token. */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  if (!token) return notFound();

  try {
    const payload = await getPayload({ config });
    const claims = verifyReceiptToken(token, payload.secret);
    if (!claims) return notFound();

    let order;
    try {
      order = await payload.findByID({
        collection: "orders",
        id: Number(claims.orderId),
        depth: 0,
        overrideAccess: true,
      });
    } catch {
      // Do not reveal whether an order exists when a capability is invalid.
      return notFound();
    }
    if (!order || String(order.orderNumber) !== claims.orderNumber) return notFound();

    // Payload collections are not generated into a typed document here. The
    // checkout route writes this exact shape, and the token check above is the
    // authorization boundary before this staff-only record is read.
    const receipt = makeOrderReceipt(order as unknown as OrderReceiptInput);
    const pdf = await createReceiptPdf(receipt);
    const safeOrderNumber = receipt.orderNumber.replace(/[^A-Za-z0-9_-]/g, "-") || "order";

    return new Response(Buffer.from(pdf), {
      status: 200,
      headers: {
        ...PRIVATE_HEADERS,
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="Gift-Heritage-Nepal-${safeOrderNumber}.pdf"`,
        "content-length": String(pdf.byteLength),
      },
    });
  } catch {
    // Keep database, font and storage diagnostics out of the public response.
    console.error("[receipt] Could not generate the order receipt.");
    return new Response("Receipt unavailable.", {
      status: 500,
      headers: { ...PRIVATE_HEADERS, "content-type": "text/plain; charset=utf-8" },
    });
  }
}
