"use client";

import Link from "next/link";

import { cn } from "@/lib/utils";
import styles from "./Button.module.css";

type Props = {
  variant?: "primary" | "secondary";
  href?: string;
  className?: string;
  children: React.ReactNode;
};

/**
 * Reference button: 0 radius, 17px 26px padding, 12px/500 uppercase label,
 * label slides up on hover or keyboard focus, with a duplicate entering below.
 *
 * The hover/focus motion is pure CSS (`Button.module.css`), so this stays a
 * plain anchor: no Motion component, no hover event listeners and nothing extra
 * to hydrate on a phone.
 */
export function Button({ variant = "primary", href = "#", className, children }: Props) {
  const cls = cn(
    styles.button,
    variant === "primary" ? styles.primary : styles.secondary,
    className
  );

  const body = (
    <span className={styles.labelRow}>
      <span className={styles.label}>{children}</span>
      <span className={`${styles.label} ${styles.labelGhost}`} aria-hidden="true">
        {children}
      </span>
    </span>
  );

  // external/hash targets stay plain anchors; internal paths navigate client-side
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
