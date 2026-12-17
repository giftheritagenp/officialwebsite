import { NextResponse } from "next/server";

/**
 * Newsletter signup. There is no mailing-list provider wired up, so the route
 * validates the address and acknowledges it — but it never pretends to have
 * stored anything, and it says so in the response body.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }

  const email = typeof body === "object" && body !== null ? (body as { email?: unknown }).email : undefined;

  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
    return NextResponse.json({ ok: false, error: "Enter a valid email address." }, { status: 422 });
  }

  return NextResponse.json({
    ok: true,
    message: "Acknowledged. This demo has no mailing list, so nothing was stored.",
  });
}
