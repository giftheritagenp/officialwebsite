import type { Metadata } from "next";

import { pageMetadata } from "@/lib/seo-metadata";

import { AdminTour } from "./AdminTour";
import { findTourView } from "./tour-data";

export const metadata: Metadata = pageMetadata({
  seo: { noIndex: true, noFollow: true },
  path: "/admin-preview",
  title: "Explore the backend — Gift Heritage Nepal",
  description: "A navigable, read-only tour of the backend using synthetic local captures and clearly marked illustrative or historical examples.",
});

export default async function AdminPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ screen?: string | string[] }>;
}) {
  const { screen } = await searchParams;
  return <AdminTour initialScreen={findTourView(screen).view.id} />;
}
