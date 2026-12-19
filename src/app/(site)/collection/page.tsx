import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHead } from "@/components/layout/PageHead";
import { GroupedCatalogue } from "@/components/ui/GroupedCatalogue";
import { brand } from "@/data/home";
import { getProductGroups } from "@/lib/grouped-catalogue";
import styles from "../inner.module.css";

export const metadata: Metadata = {
  title: `Collection — ${brand.name}`,
  description: "Explore Gift Heritage Nepal products arranged by their collections, from gift bundles to handmade favourites.",
};

type Search = { category?: string | string[] };

async function Results({ searchParams }: { searchParams: Promise<Search> }) {
  const [{ category }, groups] = await Promise.all([searchParams, getProductGroups("collection")]);
  const slug = Array.isArray(category) ? category[0] : category;
  const selected = groups.find((group) => group.slug === slug);
  const visible = selected ? [selected] : groups;
  const total = new Set(visible.flatMap((group) => group.products.map((product) => product.slug))).size;

  return (
    <>
      <PageHead
        label="( Browse by collection )"
        title="Collection"
        lead={selected?.description || "Discover every collection below. Each edit brings together the products filed in that collection."}
        aside={<span className={styles.count}>{total} {total === 1 ? "piece" : "pieces"}</span>}
      />
      <GroupedCatalogue kind="collection" groups={groups} selected={selected} />
    </>
  );
}

export default function CollectionPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <div className={styles.page}>
      <Suspense fallback={<PageHead label="( Browse by collection )" title="Collection" />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
