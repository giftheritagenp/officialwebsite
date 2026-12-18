"use client";

import { useState, useSyncExternalStore } from "react";
import { brand } from "@/data/home";

type Result = { label: string; value: string; ok?: boolean };

/** Browser facts, read once and cached so the snapshot stays referentially stable. */
let cachedEnv: Result[] | null = null;

function readEnv(): Result[] {
  if (cachedEnv) return cachedEnv;

  let framed = false;
  try {
    framed = window.self !== window.top;
  } catch {
    framed = true;
  }

  let cookieStore = true;
  try {
    document.cookie = "ghn_probe=1; SameSite=Lax; path=/";
    cookieStore = document.cookie.includes("ghn_probe=1");
    document.cookie = "ghn_probe=; Max-Age=0; path=/";
  } catch {
    cookieStore = false;
  }

  cachedEnv = [
    { label: "Page address", value: window.location.href },
    { label: "Origin", value: window.location.origin },
    { label: "Protocol", value: window.location.protocol, ok: window.location.protocol === "https:" },
    { label: "Framed (inside an iframe)", value: framed ? "YES — cookies are third-party here" : "no", ok: !framed },
    { label: "navigator.cookieEnabled", value: String(navigator.cookieEnabled), ok: navigator.cookieEnabled },
    { label: "A test cookie could be written", value: cookieStore ? "yes" : "NO", ok: cookieStore },
  ];

  return cachedEnv;
}

const emptyEnv = (): Result[] => [];

function subscribe() {
  return () => {};
}

/**
 * Answers "why can't I sign in?" without devtools: is this page framed, are
 * cookies being stored, does the login endpoint accept the demo account, and
 * does the session survive the next request.
 */
export function Diag() {
  const [run, setRun] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState(brand.email);
  const [password, setPassword] = useState("");
  const env = useSyncExternalStore(subscribe, readEnv, emptyEnv);

  async function test() {
    setBusy(true);
    setRun([]);
    const out: Result[] = [];
    try {
      const login = await fetch("/api/users/login", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const body = await login.json().catch(() => ({}));
      out.push({
        label: "POST /api/users/login",
        value: `${login.status} ${body?.message ?? body?.errors?.[0]?.message ?? ""}`.trim(),
        ok: login.ok,
      });
      out.push({
        label: "Set-Cookie header seen by JS",
        value: login.headers.get("set-cookie") ? "yes (httpOnly cookies are not visible to JS)" : "hidden by the browser",
      });

      const me = await fetch("/api/users/me", { credentials: "include", cache: "no-store" });
      const meBody = await me.json().catch(() => ({}));
      out.push({
        label: "GET /api/users/me",
        value: `${me.status} ${meBody?.user?.email ?? "(no session)"}`,
        ok: Boolean(meBody?.user),
      });

      const admin = await fetch("/admin", { credentials: "include", redirect: "follow" });
      out.push({
        label: "GET /admin after login",
        value: `${admin.status} → ${new URL(admin.url).pathname}`,
        ok: admin.url.includes("/admin") && !admin.url.includes("/login"),
      });
    } catch (error) {
      out.push({ label: "Request failed", value: String(error), ok: false });
    } finally {
      setRun(out);
      setPassword("");
      setBusy(false);
    }
  }

  const cell: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "minmax(0, 240px) minmax(0, 1fr)",
    gap: 16,
    padding: "10px 0",
    borderBottom: "1px solid #ddd8ce",
    fontSize: 14,
  };

  return (
    <main style={{ maxWidth: 860, margin: "0 auto", padding: "140px 24px 120px", fontFamily: "var(--font-mono)" }}>
      <h1 style={{ fontSize: 34, margin: "0 0 8px", letterSpacing: "-0.02em" }}>Sign-in diagnostics</h1>
      <p style={{ margin: "0 0 28px", color: "#6b6862", lineHeight: 1.6 }}>
        This page reports what the browser is doing with cookies and the session. Open it in the same
        place you were trying to reach <code>/admin</code>, then press the button.
      </p>

      <h2 style={{ fontSize: 13, textTransform: "uppercase", letterSpacing: "0.08em", color: "#6b6862", marginBottom: 4 }}>
        Environment
      </h2>
      {env.map((row) => (
        <div key={row.label} style={cell}>
          <span style={{ color: "#6b6862" }}>{row.label}</span>
          <span style={{ fontWeight: 500, color: row.ok === false ? "#a32a17" : "#12110f", wordBreak: "break-word" }}>
            {row.value}
          </span>
        </div>
      ))}

      <h2 style={{ fontSize: 13, textTransform: "uppercase", letterSpacing: "0.08em", color: "#6b6862", margin: "32px 0 4px" }}>
        Session test (admin account)
      </h2>
      <p style={{ color: "#6b6862", fontSize: 13, lineHeight: 1.6 }}>
        Use your current admin credentials. Changing the site contact email does not rename existing admin accounts.
      </p>
      <form onSubmit={(event) => { event.preventDefault(); void test(); }} style={{ display: "grid", gap: 12, marginTop: 12 }}>
        <label htmlFor="diag-admin-email">Admin email</label>
        <input
          id="diag-admin-email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          style={{ minHeight: 44, padding: "0 12px", border: "1px solid #ddd8ce", background: "#fff" }}
        />
        <label htmlFor="diag-admin-password">Password</label>
        <input
          id="diag-admin-password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          style={{ minHeight: 44, padding: "0 12px", border: "1px solid #ddd8ce", background: "#fff" }}
        />
        <button
          type="submit"
          disabled={busy || !email || !password}
          style={{
            minHeight: 46,
            padding: "0 22px",
            background: "#12110f",
            color: "#f1efea",
            border: 0,
            fontSize: 14,
            cursor: busy ? "progress" : "pointer",
          }}
        >
          {busy ? "Running…" : "Run login test"}
        </button>
      </form>
      {run.map((row) => (
        <div key={row.label} style={cell}>
          <span style={{ color: "#6b6862" }}>{row.label}</span>
          <span style={{ fontWeight: 500, color: row.ok === false ? "#a32a17" : "#1f6b43", wordBreak: "break-word" }}>
            {row.value}
          </span>
        </div>
      ))}

      <p style={{ marginTop: 32, color: "#6b6862", fontSize: 13, lineHeight: 1.6 }}>
        Reading it: if <strong>Framed</strong> says YES and the session test fails with 200 on login but no
        user on <code>/api/users/me</code>, the browser is discarding the cookie because the page is
        embedded. Signing in on a top-level tab fixes it.
      </p>
    </main>
  );
}
