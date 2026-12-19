import { deliveryDates } from "@/lib/delivery-estimate";

import { ProviderFailure } from "./providers";

/** Loops transactional templates support arrays of string/number variables.
 * No address, phone, payment proof, HTML or marketing data is sent. */
export type ReceiptVariables = Record<string, string | number | Array<Record<string, string | number>>>;

type ReceiptLine = { title: string; variant?: string | null; price: number; quantity: number };
export type ReceiptOrder = {
  orderNumber: string;
  customerName: string;
  createdAt: string;
  items?: ReceiptLine[] | null;
  subtotal?: number | null;
  discountCode?: string | null;
  discountAmount?: number | null;
  shipping?: number | null;
  total: number;
  paymentMethod?: string | null;
  paymentVerified?: boolean | null;
};

const rupees = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

function invalid(): never { throw new ProviderFailure("loops", "BAD_RECEIPT_DATA"); }
function validMoney(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}
function text(value: string, max: number): string {
  // Never pass customer-controlled markup/control characters into email copy.
  return value.trim().replace(/[<>\x00-\x1f\x7f]/g, "").slice(0, max);
}
function money(value: number): string { return `Rs ${rupees.format(value)}`; }

/** Itemized order acknowledgement, NOT a claim that a bank transfer was paid.
 * Read only the saved, server-priced Order. Refuse inconsistent source totals
 * rather than emailing an incorrect bill after a staff edit or bad import. */
export function orderReceiptVariables(order: ReceiptOrder): ReceiptVariables {
  if (!order.orderNumber || !text(order.orderNumber, 80)
    || !order.customerName || !text(order.customerName, 150) || !Array.isArray(order.items)
    || order.items.length < 1 || order.items.length > 100
    || !validMoney(order.subtotal) || !validMoney(order.discountAmount)
    || !validMoney(order.shipping) || !validMoney(order.total)
    || (order.paymentMethod !== "online" && order.paymentMethod !== "cod")) invalid();
  const items = order.items.map((line) => {
    if (typeof line.title !== "string" || !text(line.title, 255)
      || (line.variant != null && typeof line.variant !== "string")
      || !validMoney(line.price) || !Number.isSafeInteger(line.quantity)
      || line.quantity < 1 || line.quantity > 20) invalid();
    return {
      name: text(line.title, 255), variant: text(line.variant ?? "", 80),
      quantity: line.quantity, unitPrice: money(line.price), lineTotal: money(line.price * line.quantity),
    };
  });
  const sum = order.items.reduce((total, line) => total + line.price * line.quantity, 0);
  const expected = Math.max(0, order.subtotal - order.discountAmount) + order.shipping;
  if (Math.abs(sum - order.subtotal) > 0.01 || Math.abs(expected - order.total) > 0.01) invalid();
  let dates: ReturnType<typeof deliveryDates>;
  try { dates = deliveryDates(order.createdAt); }
  catch { invalid(); }
  const bankTransfer = order.paymentMethod === "online";
  return {
    orderNumber: text(order.orderNumber, 80),
    customerName: text(order.customerName, 150),
    orderDate: dates.ordered,
    deliveryFrom: dates.from,
    deliveryTo: dates.to,
    items,
    subtotal: money(order.subtotal),
    discount: money(order.discountAmount),
    discountLabel: order.discountCode ? `Discount (${text(order.discountCode, 50)})` : "Discount",
    shipping: money(order.shipping),
    total: money(order.total),
    paymentMethod: bankTransfer ? "Bank transfer" : "Cash on delivery",
    paymentStatus: bankTransfer
      ? order.paymentVerified === true
        ? "Bank transfer verified."
        : "Transfer receipt received; payment is not yet verified. We will check it before dispatch."
      : "Payment is due to the rider on delivery; nothing was charged online.",
  };
}
