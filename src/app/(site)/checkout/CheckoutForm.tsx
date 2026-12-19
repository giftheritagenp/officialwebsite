"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { deliveryChargeFor, formatPrice, FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from "@/data/site";
import { productForLine, useCart } from "@/lib/cart";
import type { PaymentInfo } from "@/lib/checkout/bank-payment";
import { CHECKOUT_FIELD_LIMITS, validateCheckoutCustomer, type CheckoutCustomer } from "@/lib/checkout/customer-details";
import { recoveryToken, revokeRecoveryBag, saveRecoveryBag } from "@/lib/crm/cart-client";

import styles from "./checkout.module.css";

type AppliedDiscount = { code: string; amount: number; label: string };
type PaymentMethod = "online" | "cod";
type Placed = {
  orderNumber: string;
  total: number;
  paymentMethod: PaymentMethod;
  shipping: number;
  estimatedDelivery?: { ordered: string; from: string; to: string };
};

export function CheckoutForm() {
  const { lines, subtotal, clear, ready } = useCart();
  const ids = {
    name: useId(),
    email: useId(),
    phone: useId(),
    city: useId(),
    preferredDeliveryLocation: useId(),
    address: useId(),
    nearbyLandmark: useId(),
    deliveryInstructions: useId(),
    code: useId(),
    proof: useId(),
    online: useId(),
    cod: useId(),
    marketing: useId(),
  };
  const fileInput = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<CheckoutCustomer>({
    name: "", email: "", phone: "", city: "", preferredDeliveryLocation: "",
    address: "", nearbyLandmark: "", deliveryInstructions: "",
  });
  const [code, setCode] = useState("");
  const [discount, setDiscount] = useState<AppliedDiscount | null>(null);
  const [codeMessage, setCodeMessage] = useState<{ tone: "error" | "ok"; text: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<Placed | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("cod");
  const [proof, setProof] = useState<File | null>(null);
  const [bank, setBank] = useState<PaymentInfo | null>(null);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [recoveryEnabled, setRecoveryEnabled] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [savingBag, setSavingBag] = useState(false);
  const [hasSavedBag, setHasSavedBag] = useState(false);
  const savedEmail = useRef("");
  const consentChoice = useRef(false);

  const delivery = deliveryChargeFor(subtotal);
  const total = Math.max(0, subtotal - (discount?.amount ?? 0)) + delivery;
  const bankReady = bank?.available === true;
  const needsProof = method === "online" && !proof;

  useEffect(() => {
    let alive = true;
    fetch("/api/payment-info", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: PaymentInfo & { ok?: boolean }) => {
        if (alive) setBank(data?.ok && data.available === true ? data : { available: false });
      })
      .catch(() => { if (alive) setBank({ available: false }); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/crm/cart")
      .then((res) => res.json())
      .then((data: { enabled?: boolean }) => {
        if (active) {
          setRecoveryEnabled(data.enabled === true);
          setHasSavedBag(Boolean(recoveryToken()));
        }
      })
      .catch(() => { /* checkout works without CRM */ });
    return () => { active = false; };
  }, []);

  async function saveBagForLater() {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email) || !lines.length) {
      setSaveMessage("Enter a valid email and add items before saving your bag.");
      return;
    }
    setSavingBag(true);
    setSaveMessage("");
    try {
      // A previous token might belong to a different email (e.g. another
      // visitor on the same browser). Revoke it before minting a new one.
      if (recoveryToken() && !(await revokeRecoveryBag(Boolean(savedEmail.current && savedEmail.current !== form.email.trim().toLowerCase())))) {
        setSaveMessage("Could not replace the previously saved bag. Try again when connected.");
        return;
      }
      setHasSavedBag(false);
      const saved = await saveRecoveryBag(form.email, lines);
      if (!saved) {
        setSaveMessage("We couldn't save the bag. Your local bag still works normally.");
        return;
      }
      if (!consentChoice.current) {
        const revoked = await revokeRecoveryBag(true);
        setSaveMessage(revoked ? "Saved bag removed; you won't get a reminder." : "Couldn't withdraw the saved bag yet. Please retry when connected.");
        return;
      }
      savedEmail.current = form.email.trim().toLowerCase();
      setHasSavedBag(true);
      setSaveMessage("Bag saved. If you leave it, we may send one email reminder after 24 hours.");
    } catch {
      setSaveMessage("We couldn't save the bag. Please try again when connected.");
    } finally { setSavingBag(false); }
  }

  async function changeMarketingConsent(checked: boolean) {
    consentChoice.current = checked;
    setMarketingConsent(checked);
    if (!checked && recoveryToken()) {
      const revoked = await revokeRecoveryBag(true);
      setSaveMessage(revoked ? "Saved bag removed; you won't get a reminder." : "Couldn't withdraw the saved bag yet. Please retry when connected.");
      if (revoked) {
        savedEmail.current = "";
        setHasSavedBag(false);
      }
    }
  }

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
    const checked = validateCheckoutCustomer(form);
    if (!checked.ok) {
      setError(checked.message);
      document.getElementById(ids[checked.field])?.focus();
      return;
    }
    if (method === "online" && !bank?.available) {
      setError("Bank transfer is unavailable right now. Please choose cash on delivery.");
      return;
    }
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
          customer: checked.customer,
          items: lines.map((line) => ({ slug: line.slug, size: line.size, qty: line.qty })),
          discountCode: discount?.code,
          paymentMethod: method,
          marketingConsent,
          savedCartToken: recoveryToken(),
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
        estimatedDelivery: data.estimatedDelivery,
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
          Order <strong>{order.orderNumber}</strong> has been received for{" "}
          <strong>{formatPrice(order.total)}</strong>. We have your contact email ({form.email})
          if we need to update you about delivery.
        </p>
        {order.estimatedDelivery && (
          <p className={styles.successBody}>
            Estimated delivery: <strong>{order.estimatedDelivery.from} – {order.estimatedDelivery.to}</strong>
            {" "}(Nepal time, 1–2 days after your order). This is an estimate;
            payment verification and courier times may affect it.
          </p>
        )}
        {order.paymentMethod === "cod" ? (
          <p className={styles.successCallout}>
            Keep <strong>{formatPrice(order.total)}</strong> ready at your delivery location. Our rider
            collects it on delivery — no card, no transfer.
          </p>
        ) : (
          <p className={styles.successCallout}>
            Your receipt is with us. We check the transfer before the order leaves the workshop.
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
    extra?: { required?: boolean; placeholder?: string; hint?: string },
  ) => (
    <div className={styles.field}>
      <label htmlFor={ids[key]}>{label}</label>
      <input
        id={ids[key]}
        name={key}
        type={type}
        autoComplete={autoComplete}
        required={extra?.required ?? true}
        maxLength={CHECKOUT_FIELD_LIMITS[key]}
        placeholder={extra?.placeholder}
        aria-describedby={extra?.hint ? `${ids[key]}-hint` : undefined}
        value={form[key]}
        onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
      />
      {extra?.hint && <span id={`${ids[key]}-hint`} className={styles.fieldHint}>{extra.hint}</span>}
    </div>
  );

  return (
    <form className={styles.grid} onSubmit={placeOrder} noValidate>
      <div className={styles.form}>
        <fieldset className={styles.section}>
          <legend className={styles.legend}>1 · Contact (no account needed)</legend>
          <div className={styles.row}>
            {field("name", "Full name", "text", "name")}
            {field("email", "Email", "email", "email")}
          </div>
          {field("phone", "Phone number", "tel", "tel", {
            placeholder: "e.g. +977 98XXXXXXXX",
            hint: "A reachable number for the delivery rider; include a country code if needed.",
          })}
        </fieldset>

        <fieldset className={styles.section}>
          <legend className={styles.legend}>2 · Delivery</legend>
          <div className={styles.row}>
            {field("city", "City / district", "text", "address-level2", { placeholder: "e.g. Kathmandu" })}
            {field("preferredDeliveryLocation", "Preferred delivery location", "text", "address-line2", {
              placeholder: "e.g. Home in Baluwatar, or office in Thamel",
              hint: "The neighbourhood, drop-off area or pickup point you prefer.",
            })}
          </div>
          <div className={styles.field}>
            <label htmlFor={ids.address}>Full delivery address</label>
            <textarea
              id={ids.address}
              name="address"
              rows={3}
              autoComplete="street-address"
              required
              maxLength={CHECKOUT_FIELD_LIMITS.address}
              aria-describedby={`${ids.address}-hint`}
              placeholder="Street, ward, municipality, and house or building"
              value={form.address}
              onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
            />
            <span id={`${ids.address}-hint`} className={styles.fieldHint}>
              Include the ward and building/house details the rider will need.
            </span>
          </div>
          {field("nearbyLandmark", "Nearby landmark (optional)", "text", "off", {
            required: false, placeholder: "e.g. opposite the community hall",
          })}
          <div className={styles.field}>
            <label htmlFor={ids.deliveryInstructions}>Delivery instructions (optional)</label>
            <textarea
              id={ids.deliveryInstructions}
              name="deliveryInstructions"
              rows={2}
              maxLength={CHECKOUT_FIELD_LIMITS.deliveryInstructions}
              placeholder="e.g. call before arriving, leave with reception"
              value={form.deliveryInstructions}
              onChange={(event) => setForm((current) => ({ ...current, deliveryInstructions: event.target.value }))}
            />
          </div>
        </fieldset>

        <fieldset className={styles.section}>
          <legend className={styles.legend}>3 · Payment</legend>
          <div className={styles.payOptions}>
            <label
              className={`${styles.payOption} ${method === "online" ? styles.payOptionActive : ""} ${!bankReady ? styles.payOptionUnavailable : ""}`}
              htmlFor={ids.online}
              aria-disabled={!bankReady}
            >
              <input
                id={ids.online}
                type="radio"
                name="paymentMethod"
                value="online"
                checked={method === "online"}
                disabled={!bankReady}
                onChange={() => setMethod("online")}
                className={styles.payRadio}
              />
              <span className={styles.payTitle}>Online payment (bank QR)</span>
              <span className={styles.payCopy}>
                {bankReady
                  ? "Scan our bank QR, transfer the total, then upload your payment receipt. No card is charged here."
                  : bank === null
                    ? "Checking bank-transfer availability…"
                    : "Bank transfer is currently unavailable. Please choose cash on delivery."}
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

          {method === "online" && bank?.available === true ? (
            <div className={styles.payPanel}>
              <div className={styles.qrWrap}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={bank.qrImage}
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
                      {bank.bankName}
                      {bank.bankBranch ? ` · ${bank.bankBranch}` : ""}
                    </dd>
                  </div>
                  <div>
                    <dt>Account name</dt>
                    <dd>{bank.accountName}</dd>
                  </div>
                  <div>
                    <dt>Account number</dt>
                    <dd className={styles.accountNumber}>{bank.accountNumber}</dd>
                  </div>
                  <div>
                    <dt>Amount</dt>
                    <dd>{formatPrice(total)}</dd>
                  </div>
                </dl>
                <p className={styles.bankNote}>{bank.note}</p>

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
                Keep <strong>{formatPrice(total)}</strong> ready at your delivery location.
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

        <fieldset className={styles.section}>
          <legend className={styles.legend}>5 · Email preferences</legend>
          <label htmlFor={ids.marketing} className={styles.consentOption}>
            <input
              id={ids.marketing}
              name="marketingConsent"
              type="checkbox"
              checked={marketingConsent}
              onChange={(event) => { void changeMarketingConsent(event.target.checked); }}
            />
            <span>
              Email me occasional product news{recoveryEnabled ? " and one reminder if I save my bag and leave it" : ""}.
              This is optional and unchecked by default. Order updates are separate.
            </span>
          </label>
          <p className={styles.consentCopy}>
            We record your choice for this checkout. You can unsubscribe using any marketing email.
            Read our <Link href="/legal/privacy">privacy policy</Link>.
          </p>
          {recoveryEnabled && marketingConsent && (
            <div className={styles.saveBagRow}>
              <button type="button" className={styles.apply} disabled={savingBag || !ready || !lines.length}
                onClick={() => { void saveBagForLater(); }}>
                {savingBag ? "Saving…" : "Save this bag for later"}
              </button>
              <span>Only after you click Save do we store this bag on our server for 14 days.</span>
            </div>
          )}
          {recoveryEnabled && hasSavedBag && (
            <button type="button" className={styles.removeSavedBag} onClick={() => {
              void revokeRecoveryBag(true).then((revoked) => {
                setSaveMessage(revoked ? "Saved bag removed and reminder consent withdrawn." : "Couldn't remove the saved bag yet. Please retry when connected.");
                if (revoked) {
                  savedEmail.current = "";
                  setHasSavedBag(false);
                  consentChoice.current = false;
                  setMarketingConsent(false);
                }
              });
            }}>
              Remove saved bag and withdraw marketing consent
            </button>
          )}
          {saveMessage && <p className={styles.consentCopy} role="status">{saveMessage}</p>}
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
                  <s className={styles.struck}>{formatPrice(SHIPPING_FEE)}</s> Free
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
          Delivery is free on product orders over {formatPrice(FREE_SHIPPING_THRESHOLD)} (before discounts) —
          otherwise {formatPrice(SHIPPING_FEE)}. At exactly {formatPrice(FREE_SHIPPING_THRESHOLD)}, the charge still applies.
        </p>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <button type="submit" className={styles.submit} disabled={placing || !ready || lines.length === 0}>
          {placing ? "Placing order…" : `Place order — ${formatPrice(total)}`}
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
