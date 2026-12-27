import styles from "./Statement.module.css";
import { statement } from "@/data/home";

/**
 * Brand statement between the hero and the new arrivals rail: a left-aligned,
 * two-tone display headline over a faint ring graphic, filling the viewport
 * below the fixed header to the same height the hero does. The eyebrow, the
 * headline and the supporting copy all share one left edge.
 *
 * Deliberately static — it is the first thing under the fold, so there is
 * nothing to wait for, and keeping it server-rendered means the page does not
 * hydrate another component for copy that never moves.
 */
export function Statement() {
  return (
    <section className={styles.section} aria-label="Our promise">
      <div className={styles.rings} aria-hidden="true">
        <svg viewBox="0 0 1000 1000" role="presentation" focusable="false">
          <circle cx="500" cy="500" r="170" />
          <circle cx="500" cy="500" r="295" />
          <circle cx="500" cy="500" r="420" />
          <circle cx="500" cy="500" r="495" />
        </svg>
      </div>

      <div className={`wrap ${styles.inner}`}>
        <p className={`label-mono ${styles.eyebrow}`}>{statement.eyebrow}</p>
        <h2 className={`mona h1-alt ${styles.title}`}>
          <span className={styles.lead}>{statement.titleLead}</span>{" "}
          <span className={styles.accent}>{statement.titleAccent}</span>
        </h2>
        <p className={styles.copy}>{statement.copy}</p>
      </div>
    </section>
  );
}
