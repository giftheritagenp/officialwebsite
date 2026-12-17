import styles from "@/app/(site)/inner.module.css";

/** Shared masthead for inner routes: mono label, Mona title, optional lead. */
export function PageHead({
  label,
  title,
  lead,
  aside,
}: {
  label: string;
  title: string;
  lead?: string;
  aside?: React.ReactNode;
}) {
  return (
    <header className={styles.head}>
      <p className={styles.label}>{label}</p>
      <div className={styles.headRow}>
        <h1 className={styles.title}>{title}</h1>
        {aside}
      </div>
      {lead && <p className={styles.lead}>{lead}</p>}
    </header>
  );
}
