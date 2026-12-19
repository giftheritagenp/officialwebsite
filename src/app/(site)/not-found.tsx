import Link from "next/link";
import { PageHead } from "@/components/layout/PageHead";
import styles from "./inner.module.css";

export default function NotFound() {
  return (
    <div className={styles.page}>
      {/* Next inserts a single noindex tag for 404 responses. This component
          cannot export metadata; the layout keeps its fallback neutral. */}
      <PageHead
        label="( Error 404 )"
        title="Nothing here"
        lead="That page does not exist — or the piece it pointed to has since sold out. The rest of the collection is still here."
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
