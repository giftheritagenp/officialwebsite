import type { Metadata } from "next";
import Link from "next/link";

import { PageHead } from "@/components/layout/PageHead";
import { brand } from "@/data/home";
import { pageMetadata } from "@/lib/seo-metadata";
import { JsonLd, pageGraph } from "@/lib/structured-data";
import inner from "../inner.module.css";
import styles from "./contact.module.css";

const lead = "A question about a gift, your order or something we can make together? Write to the Bhaktapur studio.";
export const metadata: Metadata = pageMetadata({
  path: "/contact",
  title: "Contact Gift Heritage Nepal | Orders & Gifting",
  description: "Contact Gift Heritage Nepal for order help, gifting advice, product questions or support. Our team is happy to help you find a thoughtful gift.",
});

/** Native HTML POST keeps the form working even without JavaScript. FormSubmit
 * requires the recipient to confirm its first activation email before delivery. */
export default function ContactPage() {
  return (
    <div className={inner.page}>
      <JsonLd graph={pageGraph({ path: "/contact", kind: "ContactPage", name: "Say hello", description: lead })} />
      <PageHead
        label="( Reach the studio )"
        title="Say hello"
        lead={lead}
      />

      <div className={styles.layout}>
        <aside className={styles.aside} aria-label="Studio details">
          <div>
            <p className={styles.eyebrow}>( A personal note )</p>
            <h2 className={styles.asideTitle}>Good gifts start with a conversation.</h2>
            <span className={styles.accent} aria-hidden="true" />
          </div>
          <div className={styles.studioDetails}>
            <p>Prefer to write directly?</p>
            <a href={`mailto:${brand.email}`}>{brand.email}</a>
            <span>{brand.address}</span>
          </div>
        </aside>

        <div className={styles.formPanel}>
          <div className={styles.formHeading}>
            <span className={styles.eyebrow}>( Your message · 01 / 01 )</span>
            <h2>Write us a note.</h2>
            <p>Tell us what you need. We read every message and reply as soon as we can.</p>
          </div>

          <form action={`https://formsubmit.co/${brand.email}`} method="POST" className={styles.form}>
            <input type="hidden" name="_subject" value={`New contact enquiry — ${brand.name}`} />
            <input type="hidden" name="_template" value="table" />
            {/* FormSubmit ignores submissions if a bot fills this hidden field.
                Leave its default reCAPTCHA enabled as another spam safeguard. */}
            <div className={styles.honeypot} aria-hidden="true">
              <label htmlFor="contact-website">Leave this field blank</label>
              <input
                id="contact-website"
                type="text"
                name="_honey"
                tabIndex={-1}
                autoComplete="off"
              />
            </div>

            <div className={styles.row}>
              <div className={styles.field}>
                <label htmlFor="contact-name">Your name <span aria-hidden="true">*</span></label>
                <input
                  id="contact-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Your full name"
                  maxLength={100}
                  required
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="contact-email">Email address <span aria-hidden="true">*</span></label>
                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="you@example.com"
                  maxLength={254}
                  required
                />
              </div>
            </div>

            <div className={styles.field}>
              <label htmlFor="contact-subject">What is this about? <span aria-hidden="true">*</span></label>
              <select id="contact-subject" name="subject" defaultValue="" required>
                <option value="" disabled>Choose a topic</option>
                <option value="Order enquiry">An order or delivery</option>
                <option value="Gift advice">Finding the right gift</option>
                <option value="Bulk gifting">Bulk or corporate gifting</option>
                <option value="Something else">Something else</option>
              </select>
            </div>

            <div className={styles.field}>
              <label htmlFor="contact-message">Your message <span aria-hidden="true">*</span></label>
              <textarea
                id="contact-message"
                name="message"
                rows={6}
                placeholder="Tell us a little about what you have in mind…"
                minLength={10}
                maxLength={4000}
                required
              />
            </div>

            <div className={styles.submitRow}>
              <button type="submit" className={styles.submit}>
                Send message <span aria-hidden="true">↗</span>
              </button>
              <p className={styles.finePrint}>
                FormSubmit handles delivery and may ask you to complete a verification step.
                Your details are handled as described in our <Link href="/legal/privacy">privacy policy</Link>.
              </p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
