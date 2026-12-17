"use client";

import type { HTMLAttributes } from "react";
import "./uiverse.css";

/**
 * Ported from UIverse (https://uiverse.io) — glassmorphism card style.
 * Copy any component from uiverse.io, paste its CSS into uiverse.css,
 * and wrap it in a React component like this one.
 */
export default function UiverseCard({
  children,
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`uiverse-card ${className}`} {...props}>
      {children}
    </div>
  );
}
