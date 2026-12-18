import Image from "next/image";
import Link from "next/link";
import { brand } from "@/data/home";
import styles from "./ComingSoon.module.css";

/** The five fashion photographs are cropped from the user's supplied layout
 * reference. Repeat an identical group for a seamless right-to-left strip. */
const looks = [
  { src: "/images/coming-soon/look-01.jpg", alt: "Fashion editorial portrait in orange and striped layers" },
  { src: "/images/coming-soon/look-02.jpg", alt: "Fashion editorial portrait in a checked outfit" },
  { src: "/images/coming-soon/look-03.jpg", alt: "Fashion editorial portrait against a blue sky" },
  { src: "/images/coming-soon/look-04.jpg", alt: "Fashion editorial portrait in a yellow jacket" },
  { src: "/images/coming-soon/look-05.jpg", alt: "Fashion editorial portrait in dark layers" },
] as const;

export function ComingSoon({ category }: { category: "Lights" | "Apparel" }) {
  return (
    <div className={styles.page}>
      <div
        className={styles.viewport}
        role="region"
        aria-label={`${category} editorial image slider. Focus to pause the motion.`}
        tabIndex={0}
      >
        <div className={styles.track}>
          {Array.from({ length: 6 }, (_, copy) => (
            <div key={copy} className={styles.group} aria-hidden={copy > 0}>
              {looks.map((look) => (
                <div key={look.src} className={styles.frame}>
                  <Image
                    src={look.src}
                    alt={copy === 0 ? look.alt : ""}
                    width={280}
                    height={363}
                    sizes="(max-width: 600px) 44vw, 172px"
                    loading="eager"
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className={styles.message}>
        <Link href="/collection" className={styles.brand} aria-label={`${brand.name} — back to Collection`}>
          {brand.name}
        </Link>
        <h1 className={styles.title}>Coming Soon</h1>
      </div>
    </div>
  );
}
