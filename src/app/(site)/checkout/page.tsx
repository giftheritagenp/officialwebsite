import type { Metadata } from "next";

import { PageHead } from "@/components/layout/PageHead";
import { pageMetadata } from "@/lib/seo-metadata";

import { CheckoutForm } from "./CheckoutForm";
import styles from "./checkout.module.css";

export const metadata: Metadata = pageMetadata({
  seo: { noIndex: true, noFollow: true }, path: "/checkout",
  title: "Checkout — Gift Heritage Nepal",
  description: "Complete your order. Delivery across Nepal, free over Rs 5,000.",
});

export default function CheckoutPage() {
  return (
    <div className={styles.page}>
      <PageHead label="( Checkout )" title="Checkout" aside={<span className={styles.secure}>Secure order</span>} />
      <CheckoutForm />
    </div>
  );
}
