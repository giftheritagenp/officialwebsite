import styles from "./StripMarquee.module.css";
import { stripMarquee } from "@/data/home";

/**
 * Full-width ink strip with an infinitely scrolling display marquee.
 * Track content is duplicated once; CSS animation loops -50%.
 */
export function StripMarquee() {
  const group = (
    <span className={styles.group}>
      {stripMarquee.map((phrase) => (
        <span key={phrase} className={styles.item}>
          {phrase}
          <span className={styles.star} aria-hidden="true">
            ✦
          </span>
        </span>
      ))}
    </span>
  );

  return (
    <section className={styles.strip} aria-label="Brand statement">
      <div className="marquee">
        <div className={styles.track} style={{ animationDuration: "28s" }}>
          {group}
          <span aria-hidden="true">{group}</span>
        </div>
      </div>
    </section>
  );
}
