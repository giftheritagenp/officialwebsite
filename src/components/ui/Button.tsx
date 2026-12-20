"use client";

import { cn } from "@/lib/utils";
import styles from "./Button.module.css";
import { hoverSpring } from "@/lib/motion";
import { motion } from "framer-motion";
import { MotionLink } from "@/lib/motionLink";

type Props = {
  variant?: "primary" | "secondary";
  href?: string;
  className?: string;
  children: React.ReactNode;
};

/**
 * Reference button: 0 radius, 17px 26px padding, 12px/500 uppercase label,
 * label slides up on hover or keyboard focus, with a duplicate entering below.
 */
export function Button({ variant = "primary", href = "#", className, children }: Props) {
  const cls = cn(
    styles.button,
    variant === "primary" ? styles.primary : styles.secondary,
    className
  );

  // external/hash targets stay plain anchors; internal paths navigate client-side
  const As = (href.startsWith("/") ? MotionLink : motion.a) as typeof motion.a;

  return (
    <As
      href={href}
      className={cls}
      initial={false}
      whileHover="hover"
      whileTap="tap"
      transition={hoverSpring}
    >
      <span className={styles.labelRow}>
        <span className={styles.label}>{children}</span>
        <span className={`${styles.label} ${styles.labelGhost}`} aria-hidden="true">
          {children}
        </span>
      </span>
    </As>
  );
}
