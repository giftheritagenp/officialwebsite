import type { Metadata } from "next";

import { Diag } from "./Diag";

export const metadata: Metadata = {
  title: "Browser diagnostics — Gift Heritage Nepal",
  robots: { index: false, follow: false },
};

export default function DiagPage() {
  return <Diag />;
}
