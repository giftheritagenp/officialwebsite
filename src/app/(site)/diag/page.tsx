import type { Metadata } from "next";

import { Diag } from "./Diag";
import { pageMetadata } from "@/lib/seo-metadata";

export const metadata: Metadata = pageMetadata({
  seo: { noIndex: true, noFollow: true }, path: "/diag",
  title: "Browser diagnostics — Gift Heritage Nepal",
  description: "Check browser and sign-in compatibility for the Gift Heritage Nepal admin.",
});

export default function DiagPage() {
  return <Diag />;
}
