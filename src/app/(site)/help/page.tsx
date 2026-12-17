import type { Metadata } from "next";
import { PageHead } from "@/components/layout/PageHead";
import { helpSections } from "@/data/site";
import { brand } from "@/data/home";
import styles from "../inner.module.css";

export const metadata: Metadata = {
  title: `Help — ${brand.name}`,
  description: "Sizing, delivery, returns and contact details for Gift Heritage Nepal.",
};

export default function HelpPage() {
  return (
    <div className={styles.page}>
      <PageHead
        label="( Help )"
        title="Good to know"
        lead="Sizing, delivery and returns — the three things people email about, answered without a chatbot."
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
            {"table" in section && section.table && (
              <table className={styles.table}>
                <thead>
                  <tr>
                    {section.table.head.map((h) => (
                      <th key={h} scope="col">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {section.table.rows.map((row) => (
                    <tr key={row[0]}>
                      {row.map((cell, i) => (
                        <td key={cell + i}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
