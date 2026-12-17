import type { Metadata } from "next";

import { PageHead } from "@/components/layout/PageHead";

import { CheckoutForm } from "./CheckoutForm";
import styles from "./checkout.module.css";

export const metadata: Metadata = {
  title: "Checkout — Gift Heritage Nepal",
  description: "Complete your order. Delivery across Nepal, free over Rs 5,000.",
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return (
    <div className={styles.page}>
      <PageHead label="( Checkout )" title="Checkout" aside={<span className={styles.secure}>Secure order</span>} />
      <CheckoutForm />
    </div>
  );
}
