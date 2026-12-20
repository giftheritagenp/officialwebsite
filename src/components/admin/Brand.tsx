import Image from "next/image";
import React from "react";

/** Admin wordmark, shown in the login screen and nav. */
export function BrandLogo() {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
      {/* The uploaded brand mark, served from public/brand. */}
      <Image
        src="/brand/website-logo.svg"
        alt=""
        aria-hidden="true"
        width={34}
        height={34}
        style={{ width: 34, height: 34, display: "block" }}
      />
      <span
        style={{
          fontFamily: "var(--font-mona, system-ui)",
          fontWeight: 800,
          fontSize: 26,
          letterSpacing: "-0.02em",
          textTransform: "uppercase",
          color: "var(--theme-text)",
        }}
      >
        Gift Heritage
      </span>
      <span style={{ fontSize: 11, letterSpacing: "0.16em", opacity: 0.6 }}>CMS</span>
    </span>
  );
}

export function BrandIcon() {
  return (
    <span
      aria-hidden="true"
      style={{ display: "grid", placeItems: "center", width: 26, height: 26 }}
    >
      <Image
        src="/brand/website-logo.svg"
        alt=""
        width={24}
        height={24}
        style={{ width: 24, height: 24, display: "block" }}
      />
    </span>
  );
}
