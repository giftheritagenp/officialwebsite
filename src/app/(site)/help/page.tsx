import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/layout/PageHead";
import { helpSections } from "@/data/site";
import { brand } from "@/data/home";
import styles from "../inner.module.css";

export const metadata: Metadata = {
  title: `Help — ${brand.name}`,
  description: "Delivery, returns and contact details for Gift Heritage Nepal.",
};

export default function HelpPage() {
  return (
    <div className={styles.page}>
      <PageHead
        label="( Help )"
        title="Good to know"
        lead="Delivery, returns and getting in touch — the things people email about, answered without a chatbot."
      />

      <div className={styles.articleBody}>
        {helpSections.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className={styles.section}
            style={{ paddingInline: 0, scrollMarginTop: "calc(var(--header-h) + 24px)" }}
          >
            <h2 className={styles.sectionTitle}>{section.title}</h2>
            <p className={styles.lead} style={{ marginBottom: 24 }}>
              {section.body}
            </p>
            {section.id === "contact" && (
              <Link href="/contact" className={styles.back}>
                Write to the studio <span aria-hidden="true">↗</span>
              </Link>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
