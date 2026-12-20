/** Never offer bank transfer until a staff-uploaded QR and real account
 * details exist in Store settings. Older installs may still hold the retired
 * placeholder account number below — it is refused as well. This gate is
 * rechecked server-side before a proof can be uploaded. */
export const SAMPLE_ACCOUNT_NUMBER = "0123456789012";
export const BANK_NOTE = "Transfer the displayed total, then upload your payment receipt. We verify the transfer before dispatch.";
const OLD_NOTE = "Add your order number as the reference, then upload the receipt below. We confirm the transfer before dispatch.";
const QR_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

type BankSettings = {
  paymentQr?: unknown;
  bankName?: unknown;
  bankBranch?: unknown;
  accountName?: unknown;
  accountNumber?: unknown;
  paymentNote?: unknown;
};

export type PaymentInfo =
  | { available: false }
  | { available: true; qrImage: string; bankName: string; bankBranch: string;
      accountName: string; accountNumber: string; note: string };

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function qrSource(ref: unknown): string | null {
  if (!ref || typeof ref !== "object" || Array.isArray(ref)) return null;
  const qr = ref as { mimeType?: unknown; url?: unknown };
  if (typeof qr.mimeType !== "string" || !QR_TYPES.has(qr.mimeType)
    || typeof qr.url !== "string") return null;
  try {
    // External object-storage QR uploads (Vercel Blob) are public absolute
    // URLs on this project's storage host only — arbitrary external URLs are
    // refused. Local Media URLs may have a Payload server origin, but browser
    // access must always use this storefront's origin — only the public Media
    // file route passes.
    if (/^https:\/\//i.test(qr.url)) {
      const external = new URL(qr.url);
      if (external.username || external.password) return null;
      return /(^|\.)blob\.vercel-storage\.com$/i.test(external.hostname) ? qr.url : null;
    }
    const url = new URL(qr.url, "https://store.invalid");
    if (!url.pathname.startsWith("/api/media/file/") || url.pathname.includes("..")
      || !url.pathname.slice("/api/media/file/".length)) return null;
    return url.pathname;
  } catch { return null; }
}

export function bankPaymentInfo(settings: BankSettings | null | undefined): PaymentInfo {
  const qrImage = qrSource(settings?.paymentQr);
  const bankName = text(settings?.bankName, 100);
  const accountName = text(settings?.accountName, 120);
  const accountNumber = text(settings?.accountNumber, 80);
  if (!qrImage || !bankName || !accountName || !accountNumber
    || accountNumber.replace(/[\s-]/g, "") === SAMPLE_ACCOUNT_NUMBER) return { available: false };
  const customNote = text(settings?.paymentNote, 300);
  const branch = text(settings?.bankBranch, 100);
  return {
    available: true, qrImage, bankName, accountName, accountNumber,
    // This branch came from the checked-in demo settings. Omitting an
    // unverified branch is safer than labelling a real transfer incorrectly.
    bankBranch: branch === "Jhamsikhel, Lalitpur" ? "" : branch,
    note: customNote && customNote !== OLD_NOTE ? customNote : BANK_NOTE,
  };
}
