import { NextResponse } from "next/server";

import { resolveDiscount } from "@/lib/discounts";

/** Preview endpoint used by the bag and checkout: validates a code only. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { code?: string; subtotal?: number }
    | null;

  if (!body?.code || typeof body.subtotal !== "number") {
    return NextResponse.json({ ok: false, message: "Missing code or subtotal." }, { status: 400 });
  }

  const result = await resolveDiscount(body.code, body.subtotal);
  return NextResponse.json(result);
}
