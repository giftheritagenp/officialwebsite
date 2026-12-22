"use client";

import Link from "next/link";

import { cn } from "@/lib/utils";
import styles from "./TextLink.module.css";

type Props = {
  href?: string;
  className?: string;
  children: React.ReactNode;
};

/**
 * Small uppercase link with a 1px rule that grows from the left on hover or
 * keyboard focus. The rule is a CSS transform (see TextLink.module.css) rather
 * than a Motion spring, so the link hydrates as a normal anchor.
 */
export function TextLink({ href = "#", className, children }: Props) {
  const cls = cn(styles.link, className);
  const body = (
    <>
      <span>{children}</span>
      <span className={styles.rule} aria-hidden="true" />
    </>
  );

  // internal links keep client-side navigation
  return href.startsWith("/") ? (
    <Link href={href} prefetch className={cls}>
      {body}
    </Link>
  ) : (
    <a href={href} className={cls}>
      {body}
    </a>
  );
}
