"use client";

import { useEffect, useState } from "react";

/**
 * The date in the admin header. Rendered after mount so the server render stays
 * deterministic (the admin view is prerender-checked for unstable values).
 */
export function ClientDate() {
  const [label, setLabel] = useState("");
  useEffect(() => {
    setLabel(
      new Date().toLocaleDateString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
      }),
    );
  }, []);
  return <span suppressHydrationWarning>{label || "Store overview"}</span>;
}
