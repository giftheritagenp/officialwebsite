import config from "@payload-config";
import { getPayload } from "payload";
import { NextResponse } from "next/server";

/** What the checkout shows when a customer chooses online payment. */
const FALLBACK = {
  qrImage: "/images/payment-qr.png",
  bankName: "Nabil Bank",
  bankBranch: "Jhamsikhel, Lalitpur",
  accountName: "Gift Heritage Nepal Pvt. Ltd.",
  accountNumber: "0123456789012",
  note: "Add your order number as the reference, then upload the receipt below. We confirm the transfer before dispatch.",
};

type QrDoc = { url?: string | null; sizes?: Record<string, { url?: string | null }> } | number | null;

function qrUrl(value: QrDoc) {
  if (!value || typeof value !== "object") return null;
  return value.sizes?.card?.url ?? value.url ?? null;
}

export async function GET() {
  try {
    const payload = await getPayload({ config });
    const settings = await payload.findGlobal({ slug: "store-settings", depth: 1 }).catch(() => null);

    const qr = qrUrl(settings?.paymentQr as QrDoc);

    return NextResponse.json(
      {
        ok: true,
        qrImage: qr ?? FALLBACK.qrImage,
        bankName: settings?.bankName || FALLBACK.bankName,
        bankBranch: settings?.bankBranch || FALLBACK.bankBranch,
        accountName: settings?.accountName || FALLBACK.accountName,
        accountNumber: settings?.accountNumber || FALLBACK.accountNumber,
        note: settings?.paymentNote || FALLBACK.note,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("[payment-info] falling back to defaults:", error);
    return NextResponse.json({ ok: true, ...FALLBACK }, { headers: { "cache-control": "no-store" } });
  }
}
