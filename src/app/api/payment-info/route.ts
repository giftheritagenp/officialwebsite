import config from "@payload-config";
import { getPayload } from "payload";
import { NextResponse } from "next/server";

import { bankPaymentInfo } from "@/lib/checkout/bank-payment";

/** Guest checkout shows bank transfer only with a real uploaded QR and account
 * number. Sample/fallback bank details must never be offered for payment. */
export async function GET() {
  const headers = { "cache-control": "no-store" };
  try {
    const payload = await getPayload({ config });
    const settings = await payload.findGlobal({ slug: "store-settings", depth: 1 });
    return NextResponse.json({ ok: true, ...bankPaymentInfo(settings) }, { headers });
  } catch {
    console.error("[payment-info] Bank transfer settings unavailable; COD remains available.");
    return NextResponse.json({ ok: true, available: false }, { headers });
  }
}
