import { brand } from "@/data/home";
import { formatPrice } from "@/data/site";
import { receiptPaymentLabel, type OrderReceipt } from "@/lib/receipts";

import styles from "./OrderReceiptPreview.module.css";

/** A printable-looking, accessible preview of the same receipt offered as PDF. */
export function OrderReceiptPreview({ receipt }: { receipt: OrderReceipt }) {
  const deliveryLocation = [receipt.city, receipt.preferredDeliveryLocation].filter(Boolean).join(" · ");

  return (
    <article className={styles.receipt} aria-label={`Order receipt ${receipt.orderNumber}`}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <span className={styles.brandMark} aria-hidden="true">ghn</span>
          <div>
            <p className={styles.brandName}>{brand.name}</p>
            <p className={styles.brandPlace}>{brand.address}</p>
          </div>
        </div>
        <div className={styles.receiptNumber}>
          <span>Order receipt</span>
          <strong>{receipt.orderNumber}</strong>
        </div>
      </header>

      <div className={styles.meta}>
        <div>
          <span>Order date</span>
          <strong>{receipt.orderDate}</strong>
        </div>
        <div>
          <span>Payment</span>
          <strong>{receiptPaymentLabel(receipt)}</strong>
        </div>
      </div>

      <section className={styles.section} aria-label="Receipt items">
        <h3 className={styles.sectionTitle}>Items</h3>
        <ul className={styles.items}>
          {receipt.items.map((item, index) => (
            <li key={`${item.title}-${item.variant}-${index}`} className={styles.item}>
              <div className={styles.itemDescription}>
                <p className={styles.itemName}>{item.title}</p>
                {item.variant && <p className={styles.itemVariant}>{item.variant}</p>}
                <p className={styles.itemMeta}>{item.quantity} × {formatPrice(item.price)}</p>
              </div>
              <strong className={styles.itemAmount}>{formatPrice(item.price * item.quantity)}</strong>
            </li>
          ))}
        </ul>
      </section>

      <dl className={styles.totals}>
        <div>
          <dt>Product price</dt>
          <dd>{formatPrice(receipt.subtotal)}</dd>
        </div>
        {receipt.discountAmount > 0 && (
          <div className={styles.discount}>
            <dt>Discount{receipt.discountCode ? ` (${receipt.discountCode})` : ""}</dt>
            <dd>− {formatPrice(receipt.discountAmount)}</dd>
          </div>
        )}
        <div>
          <dt>Delivery charge</dt>
          <dd>{receipt.shipping === 0 ? "Free" : formatPrice(receipt.shipping)}</dd>
        </div>
        <div className={styles.grandTotal}>
          <dt>Total amount</dt>
          <dd>{formatPrice(receipt.total)}</dd>
        </div>
      </dl>

      <section className={styles.delivery} aria-label="Delivery details">
        <h3 className={styles.sectionTitle}>Delivery to</h3>
        <p className={styles.customerName}>{receipt.customerName}</p>
        <p>{receipt.address}</p>
        <p>{deliveryLocation}</p>
        {receipt.nearbyLandmark && <p>Nearby landmark: {receipt.nearbyLandmark}</p>}
        {receipt.deliveryInstructions && <p>Instructions: {receipt.deliveryInstructions}</p>}
        <p className={styles.contact}>{receipt.customerEmail} · {receipt.phone}</p>
      </section>

      <footer className={styles.footer}>
        <p className={styles.estimate}>
          <span>Estimated delivery</span>
          <strong>{receipt.estimatedDelivery.from} – {receipt.estimatedDelivery.to}</strong>
        </p>
        <p className={styles.note}>
          This receipt records your order, not a tax invoice. Bank transfers are verified by our team before dispatch.
        </p>
        <p className={styles.brandContact}>{brand.email} · {brand.address}</p>
      </footer>
    </article>
  );
}
