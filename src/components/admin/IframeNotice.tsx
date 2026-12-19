"use client";

import React, { useState, useSyncExternalStore } from "react";

/**
 * Shown above the login form when the admin is inside an iframe — which is how
 * preview panes embed it. Browsers refuse to store third-party cookies in
 * framed pages, so sign-in silently fails and the form re-renders.
 *
 * The button is a real anchor (popups can be blocked by the embedding sandbox)
 * and the URL is printed so it can be copied even when nothing can be opened.
 */
/** Framing can only be read in the browser; the server snapshot stays null so
 *  the notice simply does not render during SSR or hydration. */
function subscribe() {
  return () => {};
}

function framedAdminUrl(): string | null {
  try {
    if (window.self !== window.top) return window.location.origin + "/admin";
    return null;
  } catch {
    // cross-origin access to window.top throws — that also means we're framed
    return window.location.origin + "/admin";
  }
}

export function IframeNotice() {
  const url = useSyncExternalStore(subscribe, framedAdminUrl, () => null);
  const [copied, setCopied] = useState(false);

  const link: React.CSSProperties = {
    color: "inherit",
    textDecoration: "underline",
    textUnderlineOffset: 2,
    fontWeight: 600,
  };

  return (
    <>
      <section className="ghn-login-intro" aria-labelledby="ghn-login-title">
        <p className="ghn-login-intro__eyebrow">GIFT HERITAGE NEPAL · STORE OPERATIONS</p>
        <h1 id="ghn-login-title">Welcome back!</h1>
        <p>Sign in to manage your store and keep every thoughtful detail in motion.</p>
      </section>
      {url ? (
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
            lineHeight: 1.55,
          }}
        >
          <strong style={{ display: "block", marginBottom: 4 }}>Sign in from a full browser tab.</strong>
          This page is embedded in a frame, and browsers refuse to keep the sign-in cookie in framed
          pages — so the form will just send you back here. Open the address below in a new tab (copy it
          into the address bar if the link is blocked), then sign in there.
          <div style={{ marginTop: 10, display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
            <a href={url} target="_blank" rel="noopener noreferrer" style={link}>
              {url}
            </a>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 2500);
                } catch {
                  setCopied(false);
                }
              }}
              style={{
                appearance: "none",
                border: "1px solid var(--theme-elevation-250)",
                background: "var(--theme-elevation-0)",
                borderRadius: 6,
                padding: "4px 10px",
                font: "inherit",
                fontSize: 12,
                color: "var(--theme-text)",
                cursor: "pointer",
              }}
            >
              {copied ? "Copied" : "Copy address"}
            </button>
            <a href="/diag" target="_blank" rel="noopener noreferrer" style={{ ...link, fontWeight: 400, fontSize: 12 }}>
              Run diagnostics
            </a>
          </div>
        </div>
      ) : null}
    </>
  );
}
