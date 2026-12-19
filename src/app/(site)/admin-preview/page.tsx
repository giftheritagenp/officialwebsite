import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo-metadata";

import styles from "./admin-preview.module.css";

export const metadata: Metadata = pageMetadata({
  seo: { noIndex: true, noFollow: true }, path: "/admin-preview",
  title: "Inside the admin — Gift Heritage Nepal",
  description: "A visual tour of the backend CRM and the Payload CMS admin, using synthetic demo data.",
});

type Shot = {
  src: string;
  title: string;
  copy: string;
  alt: string;
  width: number;
  height: number;
  mobile?: boolean;
};

// Public screenshots come from an isolated test database, never a buyer's
// records or an authenticated production session. No provider is enabled.
const CRM_SHOTS: Shot[] = [
  {
    src: "/admin-preview/16-sidebar-order.png",
    title: "The backend sidebar order",
    copy: "The twelve primary destinations run from Home through Products, Orders, Discounts, Collections, Occasions, Media, Payment Proofs, CRM, Announcements, Code Snippets and Users. CRM is collapsed here to show the whole sequence; less-used CMS screens remain under More tools.",
    alt: "Backend CRM overview with the collapsed sidebar in order: Home, Products, Orders, Discounts, Collections, Occasions, Media, Payment Proofs, CRM, Announcements, Code Snippets and Users",
    width: 1440, height: 1000,
  },
  {
    src: "/admin-preview/10-crm-overview.png",
    title: "CRM overview",
    copy: "The backend sidebar keeps every CRM feature under one dropdown. The overview shows automatic funnel counts, saved bags, outbox status and local readiness. These sample numbers are not live deliveries.",
    alt: "Payload admin with the CRM sidebar open, funnel cards and a Not ready for live CRM status",
    width: 1440, height: 960,
  },
  {
    src: "/admin-preview/11-crm-acquisition.png",
    title: "Acquisition funnel",
    copy: "A filtered Customers list, not a separate sales pipeline. This synthetic buyer has one placed order and no marketing opt-in; the retention view uses the same automatic Person fields.",
    alt: "Payload Customers filtered to Acquisition Funnel with one synthetic example.invalid buyer and a non-cancelled order count",
    width: 1440, height: 960,
  },
  {
    src: "/admin-preview/12-crm-retention.png",
    title: "Retention funnel",
    copy: "The other side of the automatic journey: this synthetic buyer has three non-cancelled placed orders. That does not imply marketing consent; opt-in is tracked separately.",
    alt: "Payload Customers filtered to Retention Funnel with one synthetic example.invalid buyer and three non-cancelled orders",
    width: 1440, height: 960,
  },
  {
    src: "/admin-preview/13-crm-deliveries.png",
    title: "Delivery queue",
    copy: "A local outbox for Twenty and Loops events. Here six synthetic Twenty records are pending, with attempts and next-run times visible. Nothing in this capture was sent to a provider.",
    alt: "Payload CRM delivery queue with six synthetic pending Twenty event keys and zero delivery attempts",
    width: 1440, height: 960,
  },
  {
    src: "/admin-preview/14-crm-recovery.png",
    title: "Recovery and privacy",
    copy: "Admins can preview a bounded Twenty-only backfill or review one blocked delivery before requeueing it. Privacy requests follow a separate guarded procedure. These controls do not send anything simply by opening the page.",
    alt: "Payload CRM queue recovery with backfill and retry controls above privacy request guidance",
    width: 1440, height: 960,
  },
  {
    src: "/admin-preview/15-crm-mobile-menu.png",
    title: "The backend menu on a phone",
    copy: "The same CRM dropdown stays inside the Payload admin drawer on smaller screens. It is not a storefront menu; the storefront's mobile bar has only Home, Shop and Bag.",
    alt: "Phone-width Payload admin drawer with the CRM dropdown expanded beneath Home",
    width: 390, height: 844, mobile: true,
  },
];

// These are older CMS captures; retain them as a visual archive and do not
// present their records or typography as a current view of the live database.
const ARCHIVE_SHOTS: Shot[] = [
  {
    src: "/admin-preview/00-sign-in.jpg",
    title: "Sign in",
    copy: "A single white card on bone, with a rust hairline across the top. This is a historical screenshot; the live admin now uses Geist Mono for body text and Helvetica for headings.",
    alt: "Historical Payload admin sign-in screen",
    width: 1440, height: 900,
  },
  {
    src: "/admin-preview/02-products.jpg",
    title: "Products",
    copy: "The catalogue with SKU, bestseller flag and last-modified date. Search, column picker and filters are Payload's own.",
    alt: "Historical Payload Products collection list",
    width: 1440, height: 1000,
  },
  {
    src: "/admin-preview/04-product-gifting.jpg",
    title: "Product — gifting",
    copy: "The Gifting tab holds occasion, collections and the “Show in Bestsellers” toggle that drives the homepage rail.",
    alt: "Historical Payload product editor showing gifting fields",
    width: 1440, height: 1000,
  },
  {
    src: "/admin-preview/05-orders.jpg",
    title: "Orders",
    copy: "Every order placed at checkout, newest first, with customer, total, payment method and status.",
    alt: "Historical Payload Orders collection list",
    width: 1440, height: 1000,
  },
  {
    src: "/admin-preview/06-order-detail.jpg",
    title: "Order detail",
    copy: "Customer and address, line items, subtotal, discount and delivery charge. The sidebar carries the payment method, the uploaded receipt and the “Payment verified” tick.",
    alt: "Historical Payload order editor with delivery, payment and line item fields",
    width: 1440, height: 1742,
  },
  {
    src: "/admin-preview/07-snippets.jpg",
    title: "Code snippets",
    copy: "Exactly three blocks — head, body, footer — each with its own switch and a note on where the code is emitted.",
    alt: "Historical Payload Code snippets global editor",
    width: 1440, height: 1231,
  },
  {
    src: "/admin-preview/09-payment-proofs.jpg",
    title: "Payment proofs",
    copy: "Receipts customers upload with a bank transfer. Stored outside the public folder and readable only by staff — open one to check the amount, then verify the order.",
    alt: "Historical Payload Payment proofs collection list",
    width: 1440, height: 1000,
  },
];

function PreviewFigure({ shot }: { shot: Shot }) {
  return (
    <figure className={`${styles.figure} ${shot.mobile ? styles.mobileFigure : ""}`}>
      <div className={styles.frame}>
        <Image
          src={shot.src}
          alt={shot.alt}
          width={shot.width}
          height={shot.height}
          sizes={shot.mobile ? "(max-width: 760px) 100vw, 390px" : "(max-width: 900px) 100vw, 1100px"}
          className={styles.image}
        />
      </div>
      <figcaption className={styles.caption}>
        <h3 className={styles.figureTitle}>{shot.title}</h3>
        <div className={styles.captionText}>
          <p className={styles.copy}>{shot.copy}</p>
          <a className={styles.fullSize} href={shot.src} target="_blank" rel="noopener noreferrer">
            Open full-size screenshot ↗
          </a>
        </div>
      </figcaption>
    </figure>
  );
}

export default function AdminPreviewPage() {
  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <p className={styles.label}>( Back office )</p>
        <h1 className={styles.title}>Inside the admin</h1>
        <p className={styles.lead}>
          See the CRM as it appears in the backend: a single sidebar section, automatic customer
          funnels and guarded recovery tools. The new images use a disposable, synthetic demo
          database—not real customer records or a connected Twenty or Loops account. Older CMS
          snapshots are archived below.
        </p>
        <p className={styles.introNote}>
          To use the current admin, open <code className={styles.code}>/admin</code> in its own
          browser tab and sign in with your staff account. Embedded previews may block login cookies.
        </p>
        <div className={styles.links}>
          <a className={styles.primary} href="#crm-preview">See CRM screenshots ↓</a>
          <Link className={styles.secondary} href="/admin" target="_blank" rel="noopener noreferrer">
            Open the admin ↗
          </Link>
          <Link className={styles.secondary} href="/diag" target="_blank" rel="noopener noreferrer">
            Sign-in diagnostics ↗
          </Link>
        </div>
      </header>

      <section id="crm-preview" className={styles.section} aria-labelledby="crm-preview-title">
        <div className={styles.sectionHead}>
          <p className={styles.label}>( Current interface · synthetic records )</p>
          <h2 className={styles.sectionTitle} id="crm-preview-title">CRM in the backend</h2>
          <p className={styles.sectionNote}>
            Captured from an isolated local Payload database with reserved <code className={styles.code}>example.invalid</code> demo contacts.
            The “Not ready” indicator is intentional: these screenshots do not represent a live provider integration.
          </p>
        </div>
        <div className={styles.grid}>
          {CRM_SHOTS.map((shot) => <PreviewFigure key={shot.src} shot={shot} />)}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="archive-title">
        <div className={styles.sectionHead}>
          <p className={styles.label}>( Visual archive )</p>
          <h2 className={styles.sectionTitle} id="archive-title">Other admin screens</h2>
          <p className={styles.sectionNote}>
            Earlier snapshots of products, orders and settings. Some copy or styling may differ
            from the current admin; no screenshot here is a source of live customer data.
          </p>
        </div>
        <div className={styles.grid}>
          {ARCHIVE_SHOTS.map((shot) => <PreviewFigure key={shot.src} shot={shot} />)}
        </div>
      </section>
    </div>
  );
}
