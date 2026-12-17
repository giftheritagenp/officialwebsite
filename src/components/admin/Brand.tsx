import React from "react";

/** Admin wordmark, shown in the login screen and nav. */
export function BrandLogo() {
  return (
    <span style={{ display: "inline-flex", alignItems: "baseline", gap: 8 }}>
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
      style={{
        display: "grid",
        placeItems: "center",
        width: 26,
        height: 26,
        background: "var(--theme-text)",
        color: "var(--theme-bg)",
        fontFamily: "var(--font-mona, system-ui)",
        fontWeight: 800,
        fontSize: 11,
        letterSpacing: "-0.02em",
      }}
    >
      GH
    </span>
  );
}
