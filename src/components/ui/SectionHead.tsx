"use client";

import { cn } from "@/lib/utils";
import styles from "./SectionHead.module.css";
import { TextLink } from "./TextLink";

type Props = {
  label: string;
  title: string;
  /** destination for the CTA */
  ctaHref?: string;
  cta?: string;
  className?: string;
  inverse?: boolean;
};

/** Section header: mono/uppercase label left, H2 right, CTA far right. */
export function SectionHead({ label, title, cta, ctaHref, className, inverse }: Props) {
  return (
    <header className={cn(styles.head, inverse && styles.inverse, className)}>
      <p className={styles.label}>{label}</p>
      <h2 className={`mona h2 ${styles.title}`}>{title}</h2>
      {cta && <TextLink className={styles.cta} href={ctaHref}>{cta}</TextLink>}
    </header>
  );
}
