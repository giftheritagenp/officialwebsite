"use client";

import Link from "next/link";
import { useId, useState } from "react";

import { FREE_SHIPPING_THRESHOLD, formatPrice, getProduct } from "@/data/site";
import { useCart } from "@/lib/cart";

import styles from "./checkout.module.css";

type AppliedDiscount = { code: string; amount: number; label: string };

export function CheckoutForm() {
  const { lines, subtotal, clear, ready } = useCart();
  const ids = {
    name: useId(),
    email: useId(),
    phone: useId(),
    city: useId(),
    address: useId(),
    code: useId(),
  };

  const [form, setForm] = useState({ name: "", email: "", phone: "", city: "", address: "" });
  const [code, setCode] = useState("");
  const [discount, setDiscount] = useState<AppliedDiscount | null>(null);
  const [codeMessage, setCodeMessage] = useState<{ tone: "error" | "ok"; text: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<{ orderNumber: string; total: number } | null>(null);

  const shipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : 150;
  const total = Math.max(0, subtotal - (discount?.amount ?? 0)) + shipping;

  async function applyCode(event: React.FormEvent) {
    event.preventDefault();
    setChecking(true);
    setCodeMessage(null);
    try {
      const res = await fetch("/api/discount", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code, subtotal }),
      });
      const data = await res.json();
      if (data.ok) {
        setDiscount({ code: data.code, amount: data.amount, label: data.label });
        setCodeMessage({ tone: "ok", text: data.message });
      } else {
        setDiscount(null);
        setCodeMessage({ tone: "error", text: data.message ?? "That code did not work." });
      }
    } catch {
      setCodeMessage({ tone: "error", text: "Could not check that code." });
    } finally {
      setChecking(false);
    }
  }

  async function placeOrder(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setPlacing(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          customer: form,
          items: lines.map((line) => ({ slug: line.slug, size: line.size, qty: line.qty })),
          discountCode: discount?.code,
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        setError(data.message ?? "Something went wrong. Please try again.");
        return;
      }
      setOrder({ orderNumber: data.orderNumber, total: data.total });
      clear();
    } catch {
      setError("Could not reach the store. Check your connection and try again.");
    } finally {
      setPlacing(false);
    }
  }

  if (order) {
    return (
      <section className={styles.success} aria-live="polite">
        <p className={styles.successLabel}>Order placed</p>
        <h2 className={styles.successTitle}>Thank you.</h2>
        <p className={styles.successBody}>
          Order <strong>{order.orderNumber}</strong> is confirmed for{" "}
          <strong>{formatPrice(order.total)}</strong>. We will email {form.email} with delivery
          details — everything leaves the workshop wrapped by hand.
        </p>
        <div className={styles.successActions}>
          <Link href="/shop" className={styles.primaryAction}>
            Keep shopping
          </Link>
          <Link href="/help" className={styles.secondaryAction}>
            Delivery & returns
          </Link>
        </div>
      </section>
    );
  }

  if (ready && lines.length === 0) {
    return (
      <section className={styles.success}>
        <h2 className={styles.successTitle}>Your bag is empty.</h2>
        <p className={styles.successBody}>Nothing to check out yet.</p>
        <Link href="/shop" className={styles.primaryAction}>
          Browse the catalogue
        </Link>
      </section>
    );
  }

  const field = (
    key: keyof typeof form,
    label: string,
    type: string,
    autoComplete: string,
    extra?: { required?: boolean; placeholder?: string },
  ) => (
    <div className={styles.field}>
      <label htmlFor={ids[key]}>{label}</label>
      <input
        id={ids[key]}
        name={key}
        type={type}
        autoComplete={autoComplete}
        required={extra?.required ?? true}
        placeholder={extra?.placeholder}
        value={form[key]}
        onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
      />
    </div>
  );

  return (
    <form className={styles.grid} onSubmit={placeOrder} noValidate>
      <div className={styles.form}>
        <fieldset className={styles.section}>
          <legend className={styles.legend}>1 · Contact</legend>
          <div className={styles.row}>
            {field("name", "Full name", "text", "name")}
            {field("email", "Email", "email", "email")}
          </div>
          {field("phone", "Phone", "tel", "tel", { required: false })}
        </fieldset>

        <fieldset className={styles.section}>
          <legend className={styles.legend}>2 · Delivery</legend>
          <div className={styles.row}>
            {field("city", "City", "text", "address-level2")}
          </div>
          <div className={styles.field}>
            <label htmlFor={ids.address}>Address</label>
            <textarea
              id={ids.address}
              name="address"
              rows={3}
              autoComplete="street-address"
              required
              value={form.address}
              onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
            />
          </div>
        </fieldset>

        <fieldset className={styles.section}>
          <legend className={styles.legend}>3 · Discount</legend>
          <div className={styles.codeRow}>
            <div className={styles.field}>
              <label htmlFor={ids.code}>Discount code</label>
              <input
                id={ids.code}
                name="code"
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder="WELCOME10"
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
              />
            </div>
            <button type="button" className={styles.apply} onClick={applyCode} disabled={checking || !code}>
              {checking ? "Checking…" : "Apply"}
            </button>
          </div>
          {codeMessage && (
            <p
              className={codeMessage.tone === "ok" ? styles.codeOk : styles.codeError}
              role={codeMessage.tone === "error" ? "alert" : "status"}
            >
              {codeMessage.text}
            </p>
          )}
        </fieldset>
      </div>

      <aside className={styles.summary} aria-label="Order summary">
        <h2 className={styles.summaryTitle}>Order summary</h2>
        <ul className={styles.summaryList}>
          {lines.map((line) => {
            const product = getProduct(line.slug);
            if (!product) return null;
            return (
              <li key={`${line.slug}-${line.size}`} className={styles.summaryLine}>
                <span>
                  {product.name}
                  {line.size && line.size !== "One size" ? ` · ${line.size}` : ""} × {line.qty}
                </span>
                <span>{formatPrice(product.price ? Number(product.price.replace(/[^\d.]/g, "")) * line.qty : 0)}</span>
              </li>
            );
          })}
        </ul>
        <dl className={styles.totals}>
          <div>
            <dt>Subtotal</dt>
            <dd>{formatPrice(subtotal)}</dd>
          </div>
          {discount && (
            <div className={styles.discountRow}>
              <dt>Discount ({discount.code})</dt>
              <dd>− {formatPrice(discount.amount)}</dd>
            </div>
          )}
          <div>
            <dt>Delivery</dt>
            <dd>{shipping === 0 ? "Free" : formatPrice(shipping)}</dd>
          </div>
          <div className={styles.grandTotal}>
            <dt>Total</dt>
            <dd>{formatPrice(total)}</dd>
          </div>
        </dl>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <button type="submit" className={styles.submit} disabled={placing || !ready || lines.length === 0}>
          {placing ? "Placing order…" : `Place order — ${formatPrice(total)}`}
        </button>
        <p className={styles.note}>
          Cash on delivery inside Kathmandu Valley. No card is charged on this site.
        </p>
      </aside>
    </form>
  );
}
