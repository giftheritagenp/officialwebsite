import { deliveryDates } from "@/lib/delivery-estimate";

export type ReceiptPaymentMethod = "online" | "cod";

export type ReceiptDeliveryEstimate = {
  ordered: string;
  from: string;
  to: string;
};

export type ReceiptItem = {
  title: string;
  variant: string;
  price: number;
  quantity: number;
};

/** The customer-facing snapshot of a saved order. It never includes payment-proof files. */
export type OrderReceipt = {
  orderNumber: string;
  createdAt: string;
  orderDate: string;
  customerName: string;
  customerEmail: string;
  phone: string;
  city: string;
  preferredDeliveryLocation: string;
  address: string;
  nearbyLandmark: string;
  deliveryInstructions: string;
  items: ReceiptItem[];
  subtotal: number;
  discountCode: string;
  discountAmount: number;
  shipping: number;
  total: number;
  paymentMethod: ReceiptPaymentMethod;
  paymentVerified: boolean;
  status: string;
  estimatedDelivery: ReceiptDeliveryEstimate;
};

export type OrderReceiptInput = Omit<OrderReceipt, "orderDate" | "estimatedDelivery">;

/** Keep the capability as a separate property from the receipt content. */
export type PlacedOrderReceipt = OrderReceipt & { receiptToken: string };

/**
 * Build the same display model for the immediate checkout response and for a
 * later PDF request. Dates use the existing Nepal-time delivery convention.
 */
export function makeOrderReceipt(input: OrderReceiptInput): OrderReceipt {
  const estimatedDelivery = deliveryDates(input.createdAt);
  return {
    ...input,
    orderDate: estimatedDelivery.ordered,
    estimatedDelivery,
  };
}

export function receiptPaymentLabel(receipt: Pick<OrderReceipt, "paymentMethod" | "paymentVerified">) {
  if (receipt.paymentMethod === "cod") return "Cash on delivery";
  return receipt.paymentVerified ? "Bank transfer verified" : "Bank transfer pending verification";
}
