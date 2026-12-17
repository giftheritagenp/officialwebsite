import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import styles from "./admin-preview.module.css";

export const metadata: Metadata = {
  title: "Inside the admin — Gift Heritage Nepal",
  description: "A walkthrough of the Payload CMS admin: dashboard, products, orders and code snippets.",
  robots: { index: false, follow: false },
};

const SHOTS = [
  {
    src: "/admin-preview/00-sign-in.jpg",
    title: "Sign in",
    copy: "A single white card on bone, with a rust hairline across the top — Archivo for the fields, Helvetica for the wordmark.",
  },
  {
    src: "/admin-preview/01-dashboard.jpg",
    title: "Home",
    copy: "Revenue, orders, products and average order across the top; a 14-day revenue chart and Top products underneath; recent orders with status pills, low stock and quick actions on the right.",
  },
  {
    src: "/admin-preview/02-products.jpg",
    title: "Products",
    copy: "The catalogue with SKU, bestseller flag and last-modified date. Search, column picker and filters are Payload's own.",
  },
  {
    src: "/admin-preview/03-product-edit.jpg",
    title: "Product — sections 1 to 6",
    copy: "Meta & slug, story & media, pricing & stock, variants, size & weight, manufacturer — in the order the brief specifies.",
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
    src: "/admin-preview/08-announcements.jpg",
    title: "Announcements",
    copy: "Messages for the sliding bar above the storefront header; active ones only, ordered by the number you set.",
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
          Ten snapshots of the Payload CMS that ships with this site — real data, not mockups,
          in the storefront palette with Archivo body text and Helvetica headings. The live
          admin is at <code className={styles.code}>/admin</code>; sign in there from its own browser
          tab, because embedded previews cannot keep the session cookie.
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
