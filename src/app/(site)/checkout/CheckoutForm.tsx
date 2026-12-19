"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { deliveryChargeFor, formatPrice } from "@/data/site";
import { productForLine, useCart } from "@/lib/cart";

import styles from "./checkout.module.css";

type AppliedDiscount = { code: string; amount: number; label: string };
type PaymentMethod = "online" | "cod";
type BankInfo = {
  qrImage: string;
  bankName: string;
  bankBranch: string;
  accountName: string;
  accountNumber: string;
  note: string;
};
type Placed = {
  orderNumber: string;
  total: number;
  paymentMethod: PaymentMethod;
  shipping: number;
};

const PROOF_HINT = "A screenshot or PDF of the transfer — up to 8 MB.";

export function CheckoutForm() {
  const { lines, subtotal, clear, ready } = useCart();
  const ids = {
    name: useId(),
    email: useId(),
    phone: useId(),
    city: useId(),
    address: useId(),
    code: useId(),
    proof: useId(),
    online: useId(),
    cod: useId(),
  };
  const fileInput = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({ name: "", email: "", phone: "", city: "", address: "" });
  const [code, setCode] = useState("");
  const [discount, setDiscount] = useState<AppliedDiscount | null>(null);
  const [codeMessage, setCodeMessage] = useState<{ tone: "error" | "ok"; text: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<Placed | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("online");
  const [proof, setProof] = useState<File | null>(null);
  const [bank, setBank] = useState<BankInfo | null>(null);

  const delivery = deliveryChargeFor(subtotal);
  const total = Math.max(0, subtotal - (discount?.amount ?? 0)) + delivery;
  const needsProof = method === "online" && !proof;

  useEffect(() => {
    if (method !== "online" || bank) return;
    let alive = true;
    fetch("/api/payment-info")
      .then((res) => res.json())
      .then((data) => {
        if (alive && data?.ok) setBank(data as BankInfo);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [method, bank]);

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

    if (method === "online" && !proof) {
      setError("Attach your payment receipt before placing the order.");
      fileInput.current?.focus();
      return;
    }

    setPlacing(true);
    try {
      const body = new FormData();
      body.append(
        "payload",
        JSON.stringify({
          customer: form,
          items: lines.map((line) => ({ slug: line.slug, size: line.size, qty: line.qty })),
          discountCode: discount?.code,
          paymentMethod: method,
        }),
      );
      if (method === "online" && proof) body.append("proof", proof);

      const res = await fetch("/api/checkout", { method: "POST", body });
      const data = await res.json();
      if (!data.ok) {
        setError(data.message ?? "Something went wrong. Please try again.");
        return;
      }
      setOrder({
        orderNumber: data.orderNumber,
        total: data.total,
        shipping: data.shipping,
        paymentMethod: data.paymentMethod,
      });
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
        {order.paymentMethod === "cod" ? (
          <p className={styles.successCallout}>
            Keep <strong>{formatPrice(order.total)}</strong> ready at your pickup location. Our rider
            collects it on delivery — no card, no transfer.
          </p>
        ) : (
          <p className={styles.successCallout}>
            Your receipt is with us. We check the transfer and email you a confirmation before the
            order leaves the workshop.
          </p>
        )}
        <div className={styles.successActions}>
          <Link href="/shop" className={styles.primaryAction}>
            Keep shopping
          </Link>
          <Link href="/help" className={styles.secondaryAction}>
            Delivery &amp; returns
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
          <div className={styles.row}>{field("city", "City", "text", "address-level2")}</div>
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
          <legend className={styles.legend}>3 · Payment</legend>
          <div className={styles.payOptions}>
            <label
              className={`${styles.payOption} ${method === "online" ? styles.payOptionActive : ""}`}
              htmlFor={ids.online}
            >
              <input
                id={ids.online}
                type="radio"
                name="paymentMethod"
                value="online"
                checked={method === "online"}
                onChange={() => setMethod("online")}
                className={styles.payRadio}
              />
              <span className={styles.payTitle}>Online payment</span>
              <span className={styles.payCopy}>
                Scan our bank QR, pay the total, then upload the receipt. No card is charged here.
              </span>
            </label>

            <label
              className={`${styles.payOption} ${method === "cod" ? styles.payOptionActive : ""}`}
              htmlFor={ids.cod}
            >
              <input
                id={ids.cod}
                type="radio"
                name="paymentMethod"
                value="cod"
                checked={method === "cod"}
                onChange={() => setMethod("cod")}
                className={styles.payRadio}
              />
              <span className={styles.payTitle}>Cash on delivery</span>
              <span className={styles.payCopy}>
                Pay the rider when it arrives. Nothing to upload — place the order straight away.
              </span>
            </label>
          </div>

          {method === "online" ? (
            <div className={styles.payPanel}>
              <div className={styles.qrWrap}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={bank?.qrImage ?? "/images/payment-qr.png"}
                  alt="Bank QR code to pay Gift Heritage Nepal"
                  className={styles.qrImage}
                  width={220}
                  height={220}
                />
                <p className={styles.qrCaption}>Scan with your banking app</p>
              </div>
              <div className={styles.bankDetails}>
                <dl>
                  <div>
                    <dt>Bank</dt>
                    <dd>
                      {bank?.bankName ?? "Nabil Bank"}
                      {bank?.bankBranch ? ` · ${bank.bankBranch}` : ""}
                    </dd>
                  </div>
                  <div>
                    <dt>Account name</dt>
                    <dd>{bank?.accountName ?? "Gift Heritage Nepal Pvt. Ltd."}</dd>
                  </div>
                  <div>
                    <dt>Account number</dt>
                    <dd className={styles.accountNumber}>{bank?.accountNumber ?? "0123456789012"}</dd>
                  </div>
                  <div>
                    <dt>Amount</dt>
                    <dd>{formatPrice(total)}</dd>
                  </div>
                </dl>
                <p className={styles.bankNote}>{bank?.note ?? PROOF_HINT}</p>

                <div className={styles.uploadField}>
                  <label htmlFor={ids.proof}>Proof of payment (required)</label>
                  <div className={styles.uploadRow}>
                    <button
                      type="button"
                      className={styles.chooseFile}
                      onClick={() => fileInput.current?.click()}
                    >
                      {proof ? "Replace file" : "Choose file"}
                    </button>
                    <span className={styles.fileName} aria-live="polite">
                      {proof ? proof.name : "PDF, JPG, PNG or WEBP · max 8 MB"}
                    </span>
                  </div>
                  <input
                    ref={fileInput}
                    id={ids.proof}
                    name="proof"
                    type="file"
                    accept="image/*,application/pdf"
                    className={styles.fileInput}
                    onChange={(event) => {
                      setProof(event.target.files?.[0] ?? null);
                      setError("");
                    }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className={styles.codPanel}>
              <p className={styles.codHeadline}>
                Keep <strong>{formatPrice(total)}</strong> ready at your pickup location.
              </p>
              <p className={styles.codCopy}>
                Nothing is charged now. The rider collects the full amount on delivery — exact change
                is appreciated.
              </p>
            </div>
          )}
        </fieldset>

        <fieldset className={styles.section}>
          <legend className={styles.legend}>4 · Discount</legend>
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
            const product = productForLine(line);
            if (!product) return null;
            return (
              <li key={`${line.slug}-${line.size}`} className={styles.summaryLine}>
                <span>
                  {product.name}
                  {line.size && line.size !== "One size" ? ` · ${line.size}` : ""} × {line.qty}
                  {product.conceptImage && " · Illustrative concept"}
                </span>
                <span>
                  {formatPrice(
                    product.price ? Number(product.price.replace(/[^\d.]/g, "")) * line.qty : 0,
                  )}
                </span>
              </li>
            );
          })}
        </ul>
        <dl className={styles.totals}>
          <div>
            <dt>Product price</dt>
            <dd>{formatPrice(subtotal)}</dd>
          </div>
          {discount && (
            <div className={styles.discountRow}>
              <dt>Discount ({discount.code})</dt>
              <dd>− {formatPrice(discount.amount)}</dd>
            </div>
          )}
          <div>
            <dt>Delivery charge</dt>
            <dd>
              {delivery === 0 ? (
                <>
                  <s className={styles.struck}>Rs 150</s> Free
                </>
              ) : (
                formatPrice(delivery)
              )}
            </dd>
          </div>
          <div className={styles.grandTotal}>
            <dt>Total amount</dt>
            <dd>{formatPrice(total)}</dd>
          </div>
        </dl>
        <p className={styles.deliveryRule}>
          Delivery is free on product orders over {formatPrice(5000)} — otherwise Rs 150.
        </p>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <button type="submit" className={styles.submit} disabled={placing || !ready || lines.length === 0}>
          {placing
            ? "Placing order…"
            : method === "online"
              ? `Pay & place order — ${formatPrice(total)}`
              : `Place order — ${formatPrice(total)}`}
        </button>
        <p className={styles.note}>
          {method === "online"
            ? needsProof
              ? "Attach the receipt to continue — we verify the transfer before dispatch."
              : "Receipt attached. We confirm the transfer before the order ships."
            : "No payment now. Keep the total ready for the rider."}
        </p>
      </aside>
    </form>
  );
}
