import Link from "next/link";
import { PageHead } from "@/components/layout/PageHead";
import styles from "./inner.module.css";

export default function NotFound() {
  return (
    <div className={styles.page}>
      {/* React 19 hoists these into <head>; not-found.tsx cannot export metadata */}
      <title>Page not found — BATCH®</title>
      <meta name="robots" content="noindex" />
      <PageHead
        label="( Error 404 )"
        title="Lost the thread"
        lead="That page does not exist — or it belonged to a batch that has since sold through."
      />
      <div className={styles.empty}>
        <div className={styles.chips}>
          <Link href="/shop" className={styles.chip}>
            Shop the catalogue
          </Link>
          <Link href="/" className={styles.chip}>
            Back home
          </Link>
        </div>
      </div>
    </div>
  );
}
