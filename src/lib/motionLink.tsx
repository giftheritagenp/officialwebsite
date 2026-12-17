"use client";

import Link from "next/link";
import { motion } from "framer-motion";

/**
 * `Link` with Framer Motion's animation props attached. The chrome's hover
 * springs were built on `motion.a`, which forced a full page load on every
 * internal click — this keeps the springs and the client-side transition.
 */
export const MotionLink = motion.create(Link);
