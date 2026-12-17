"use client";

import React, { useEffect, useState } from "react";

/**
 * Shown above the login form when the admin is being viewed inside an iframe —
 * which is how preview panes embed it. Browsers refuse to store third-party
 * cookies in framed pages, so sign-in silently fails and the form re-renders.
 * Opening the admin as a top-level tab fixes it, so say so instead of looping.
 */
export function IframeNotice() {
  const [framed, setFramed] = useState(false);

  useEffect(() => {
    try {
      setFramed(window.self !== window.top);
    } catch {
      // cross-origin access to window.top throws — that also means we're framed
      setFramed(true);
    }
  }, []);

  if (!framed) return null;

  return (
    <div
      role="status"
      style={{
        margin: "0 0 20px",
        padding: "14px 16px",
        border: "1px solid var(--theme-elevation-200)",
        borderLeft: "3px solid #c8431c",
        borderRadius: 8,
        background: "var(--theme-elevation-50)",
        color: "var(--theme-text)",
        fontSize: 13,
        lineHeight: 1.5,
      }}
    >
      <strong style={{ display: "block", marginBottom: 4 }}>
        Open the admin in its own tab to sign in.
      </strong>
      This preview runs inside a frame, and browsers block the sign-in cookie in framed pages — the
      form would just send you back here.{" "}
      <button
        type="button"
        onClick={() => window.open(window.location.href, "_blank", "noopener,noreferrer")}
        style={{
          appearance: "none",
          border: 0,
          background: "none",
          padding: 0,
          font: "inherit",
          color: "inherit",
          textDecoration: "underline",
          textUnderlineOffset: 2,
          cursor: "pointer",
        }}
      >
        Open in a new tab
      </button>
    </div>
  );
}
