import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo-metadata";

import styles from "./admin-preview.module.css";

export const metadata: Metadata = pageMetadata({
  seo: { noIndex: true, noFollow: true }, path: "/admin-preview",
  title: "Inside the admin — Gift Heritage Nepal",
  description: "A walkthrough of the Payload CMS admin: dashboard, products, orders and code snippets.",
});

const SHOTS = [
  {
    src: "/admin-preview/00-sign-in.jpg",
    title: "Sign in",
    copy: "A single white card on bone, with a rust hairline across the top. This is a historical screenshot; the live admin now uses Geist Mono for body text and Helvetica for headings.",
  },
  {
    src: "/admin-preview/02-products.jpg",
    title: "Products",
    copy: "The catalogue with SKU, bestseller flag and last-modified date. Search, column picker and filters are Payload's own.",
  },
  {
    src: "/admin-preview/04-product-gifting.jpg",
    title: "Product — gifting",
    copy: "The Gifting tab holds occasion, collections and the “Show in Bestsellers” toggle that drives the homepage rail.",
  },
  {
    src: "/admin-preview/05-orders.jpg",
    title: "Orders",
    copy: "Every order placed at checkout, newest first, with customer, total, payment method and status.",
  },
  {
    src: "/admin-preview/06-order-detail.jpg",
    title: "Order detail",
    copy: "Customer and address, line items, subtotal, discount and delivery charge. The sidebar carries the payment method, the uploaded receipt and the “Payment verified” tick.",
  },
  {
    src: "/admin-preview/07-snippets.jpg",
    title: "Code snippets",
    copy: "Exactly three blocks — head, body, footer — each with its own switch and a note on where the code is emitted.",
  },
  {
    src: "/admin-preview/09-payment-proofs.jpg",
    title: "Payment proofs",
    copy: "Receipts customers upload with a bank transfer. Stored outside the public folder and readable only by staff — open one to check the amount, then verify the order.",
  },
];

export default function AdminPreviewPage() {
  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <p className={styles.label}>( Back office )</p>
        <h1 className={styles.title}>Inside the admin</h1>
        <p className={styles.lead}>
          Selected historical snapshots of the Payload CMS — showing the admin design, not
          current product details or typography. The live admin uses Geist Mono for body text
          and Helvetica for headings. For the current catalogue, open it at{" "}
          <code className={styles.code}>/admin</code> in its own browser tab; embedded previews
          cannot keep the session cookie.
        </p>
        <div className={styles.links}>
          <Link className={styles.primary} href="/admin" target="_blank">
            Open the live admin ↗
          </Link>
          <Link className={styles.secondary} href="/diag" target="_blank">
            Sign-in diagnostics ↗
          </Link>
        </div>
      </header>

      <div className={styles.grid}>
        {SHOTS.map((shot) => (
          <figure key={shot.src} className={styles.figure}>
            <div className={styles.frame}>
              <Image
                src={shot.src}
                alt={`${shot.title} screen of the admin`}
                width={1440}
                height={900}
                sizes="(max-width: 900px) 100vw, 1100px"
                className={styles.image}
              />
            </div>
            <figcaption className={styles.caption}>
              <h2 className={styles.figureTitle}>{shot.title}</h2>
              <p className={styles.copy}>{shot.copy}</p>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
