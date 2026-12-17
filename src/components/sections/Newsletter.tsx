"use client";

import { useState } from "react";
import styles from "./Newsletter.module.css";
import { newsletter } from "@/data/home";

/** Newsletter — heading row with an inline 52px input + attached button. */
export function Newsletter() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <section className={styles.section} aria-label="Newsletter">
      <div className="wrap">
        <p className={`label-mono ${styles.label}`}>{newsletter.label}</p>

        <div className={styles.row}>
          <div className={styles.head}>
            <h2 className={`mona h2 ${styles.title}`}>{newsletter.title}</h2>
            <p className={styles.note}>{newsletter.note}</p>
            <p className={styles.note} role="status" aria-live="polite">
              {sent ? "Thanks — you are on the list for early access." : ""}
            </p>
            {error && (
              <p id="newsletter-error" className={styles.error} role="alert">
                {error}
              </p>
            )}
          </div>

          <form
            className={styles.form}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!email || pending) return;
              setPending(true);
              setError(null);
              try {
                const res = await fetch("/api/newsletter", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ email }),
                });
                const data = (await res.json()) as { ok: boolean; error?: string };
                if (!res.ok || !data.ok) {
                  setError(data.error ?? "Something went wrong. Try again.");
                } else {
                  setSent(true);
                }
              } catch {
                setError("Network error. Try again.");
              } finally {
                setPending(false);
              }
            }}
          >
            <label className="sr-only" htmlFor="newsletter-email">
              Email address
            </label>
            <input
              id="newsletter-email"
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setSent(false);
                setError(null);
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "newsletter-error" : undefined}
              placeholder="Email address"
              className={styles.input}
            />
            <button type="submit" className={styles.submit} disabled={pending}>
              {pending ? "Sending…" : sent ? "You’re in ✓" : newsletter.cta}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
