import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHead } from "@/components/layout/PageHead";
import { GroupedCatalogue } from "@/components/ui/GroupedCatalogue";
import { brand } from "@/data/home";
import { getProductGroups } from "@/lib/grouped-catalogue";
import styles from "../inner.module.css";

export const metadata: Metadata = {
  title: `Occasions — ${brand.name}`,
  description: "Discover thoughtful gifts grouped by occasion at Gift Heritage Nepal.",
};

type Search = { occasion?: string | string[] };

async function Results({ searchParams }: { searchParams: Promise<Search> }) {
  const [{ occasion }, groups] = await Promise.all([searchParams, getProductGroups("occasion")]);
  const slug = Array.isArray(occasion) ? occasion[0] : occasion;
  const selected = groups.find((group) => group.slug === slug);
  const visible = selected ? [selected] : groups;
  const total = new Set(visible.flatMap((group) => group.products.map((product) => product.slug))).size;

  return (
    <>
      <PageHead
        label="( Gift by occasion )"
        title="Occasions"
        lead={selected?.description || "Find a gift for the moment. Products appear under the occasion assigned to them in the catalogue."}
        aside={<span className={styles.count}>{total} {total === 1 ? "piece" : "pieces"}</span>}
      />
      <GroupedCatalogue kind="occasion" groups={groups} selected={selected} />
    </>
  );
}

export default function OccasionsPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <div className={styles.page}>
      <Suspense fallback={<PageHead label="( Gift by occasion )" title="Occasions" />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
