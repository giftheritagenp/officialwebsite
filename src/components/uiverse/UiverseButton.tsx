"use client";

import type { ButtonHTMLAttributes } from "react";
import "./uiverse.css";

/**
 * Ported from UIverse (https://uiverse.io) — "Neumorphic Button" style.
 * UIverse ships copy-paste HTML/CSS; this is the React + Tailwind-friendly version.
 * Add more components from uiverse.io into this folder the same way.
 */
export default function UiverseButton({
  children,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={`uiverse-btn ${className}`} {...props}>
      {children}
    </button>
  );
}
