"use client";

import { cn } from "@/lib/utils";
import styles from "./TextLink.module.css";
import { motion } from "framer-motion";
import { MotionLink } from "@/lib/motionLink";
import { hoverSpring } from "@/lib/motion";

type Props = {
  href?: string;
  className?: string;
  children: React.ReactNode;
};

/** Small uppercase link with a 1px rule that grows from left on hover. */
export function TextLink({ href = "#", className, children }: Props) {
  // internal links keep the hover spring but navigate client-side
  const Link_ = (href.startsWith("/") ? MotionLink : motion.a) as typeof motion.a;

  return (
    <Link_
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
    </Link_>
  );
}
