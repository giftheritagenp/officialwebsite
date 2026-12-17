"use client";

import { cn } from "@/lib/utils";
import styles from "./TextLink.module.css";
import { motion } from "framer-motion";
import { hoverSpring } from "@/lib/motion";

type Props = {
  href?: string;
  className?: string;
  children: React.ReactNode;
};

/** Small uppercase link with a 1px rule that grows from left on hover. */
export function TextLink({ href = "#", className, children }: Props) {
  return (
    <motion.a
      href={href}
      className={cn(styles.link, className)}
      initial={false}
      whileHover="hover"
      transition={hoverSpring}
    >
      <span>{children}</span>
      <motion.span
        className={styles.rule}
        variants={{ hover: { scaleX: 1 } }}
        style={{ originX: 0 }}
        transition={hoverSpring}
      />
    </motion.a>
  );
}
