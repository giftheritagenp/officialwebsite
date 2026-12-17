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
 * spring hover — label slides up, duplicate slides in from below (y 100%).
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
        <motion.span
          className={styles.label}
          variants={{ hover: { y: "-100%" }, tap: { y: "-80%" } }}
          transition={hoverSpring}
        >
          {children}
        </motion.span>
        <motion.span
          className={`${styles.label} ${styles.labelGhost}`}
          aria-hidden="true"
          variants={{ hover: { y: "0%" }, tap: { y: "20%" } }}
          transition={hoverSpring}
        >
          {children}
        </motion.span>
      </span>
    </As>
  );
}
