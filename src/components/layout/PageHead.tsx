import styles from "@/app/(site)/inner.module.css";

/**
 * Shared masthead for inner routes: mono label, Mona title, optional lead.
 * `level` exists because a product page also uses this for its "you might also
 * like" band — two <h1>s on one page is a real outline break, not a style nit.
 */
export function PageHead({
  label,
  title,
  lead,
  aside,
  level = 1,
  size = "page",
}: {
  label: string;
  title: string;
  lead?: string;
  aside?: React.ReactNode;
  level?: 1 | 2;
  size?: "page" | "section";
}) {
  const Tag = level === 1 ? "h1" : "h2";
  const titleClass = size === "section" ? styles.sectionTitle : styles.title;

  return (
    <header className={styles.head}>
      <p className={styles.label}>{label}</p>
      <div className={styles.headRow}>
        <Tag className={titleClass}>{title}</Tag>
        {aside}
      </div>
      {lead && <p className={styles.lead}>{lead}</p>}
    </header>
  );
}
