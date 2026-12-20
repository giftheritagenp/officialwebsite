"use client";

import styles from "./StripMarquee.module.css";
import { stripMarquee } from "@/data/home";
import { usePauseOffscreen } from "@/lib/usePauseOffscreen";

/** Two equal groups let the right-to-left animation reset without a visible jump. */
export function StripMarquee() {
  // The marquee is animated by CSS, so it keeps the compositor busy on every
  // device even when it is far below the fold — halt it while off-screen.
  const sectionRef = usePauseOffscreen<HTMLElement>();

  return (
    <section ref={sectionRef} className={styles.strip} aria-label="Brand statement">

      <div className={styles.viewport}>
        <div className={styles.track}>
          {[0, 1].map((copy) => (
            <span key={copy} className={styles.group} aria-hidden={copy === 1 ? true : undefined}>
              {stripMarquee.map((phrase) => (
                <span key={phrase} className={styles.item}>
                  {phrase}
                  <span className={styles.star} aria-hidden="true">
                    ✦
                  </span>
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
