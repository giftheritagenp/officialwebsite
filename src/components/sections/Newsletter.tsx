"use client";

import { useState } from "react";
import styles from "./Newsletter.module.css";
import { newsletter } from "@/data/home";

/** Newsletter — heading row with an inline 52px input + attached button. */
export function Newsletter() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  return (
    <section className={styles.section} aria-label="Newsletter">
      <div className="wrap">
        <p className={`label-mono ${styles.label}`}>{newsletter.label}</p>

        <div className={styles.row}>
          <div className={styles.head}>
            <h2 className={`mona h2 ${styles.title}`}>{newsletter.title}</h2>
            <p className={styles.note}>{newsletter.note}</p>
          </div>

          <form
            className={styles.form}
            onSubmit={(e) => {
              e.preventDefault();
              if (email) setSent(true);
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
              }}
              placeholder="Email address"
              className={styles.input}
            />
            <button type="submit" className={styles.submit}>
              {sent ? "You’re in ✓" : newsletter.cta}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
