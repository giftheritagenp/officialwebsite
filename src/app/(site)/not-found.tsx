import Link from "next/link";
import { PageHead } from "@/components/layout/PageHead";
import { brand } from "@/data/home";
import styles from "./inner.module.css";

export default function NotFound() {
  return (
    <div className={styles.page}>
      {/* React 19 hoists these into <head>; not-found.tsx cannot export metadata */}
      {/* one string child: React renders a title with mixed children empty */}
      <title>{`Page not found — ${brand.name}`}</title>
      <meta name="robots" content="noindex" />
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
