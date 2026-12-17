import type { Transition } from "framer-motion";

/** Motion tokens extracted from the reference (durations 150/400, ease-out). */
export const DUR = {
  fast: 0.15,
  base: 0.4,
} as const;

/** Hover spring estimate (reference uses spring hovers; params tuned in Phase 4). */
export const hoverSpring: Transition = {
  type: "spring",
  stiffness: 300,
  damping: 25,
  mass: 0.6,
};

/** Entrance transition — in-view fade/slide, ease-out 400ms. */
export const enter: Transition = {
  duration: DUR.base,
  ease: [0, 0, 0.58, 1],
};

/** Entrance variant for section reveals (staggered children). */
export const enterContainer = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.08, delayChildren: 0.05 },
  },
} as const;

export const enterItem = {
  hidden: { opacity: 0, y: 30 },
  show: { opacity: 1, y: 0, transition: enter },
} as const;
