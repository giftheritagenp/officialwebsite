import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHead } from "@/components/layout/PageHead";
import { GroupedCatalogue } from "@/components/ui/GroupedCatalogue";
import { brand } from "@/data/home";
import { getProductGroups } from "@/lib/grouped-catalogue";
import { getDirectorySeo } from "@/lib/seo-content";
import { pageMetadata } from "@/lib/seo-metadata";
import styles from "../inner.module.css";

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    seo: await getDirectorySeo("collection"),
    path: "/collection",
    title: `Collection — ${brand.name}`,
    description: "Explore Gift Heritage Nepal products arranged by their collections, from gift bundles to handmade favourites.",
  });
}

type Search = { category?: string | string[] };

async function Results({ searchParams }: { searchParams: Promise<Search> }) {
  const [{ category }, groups, seo] = await Promise.all([searchParams, getProductGroups("collection"), getDirectorySeo("collection")]);
  const slug = Array.isArray(category) ? category[0] : category;
  const selected = groups.find((group) => group.slug === slug);
  const visible = selected ? [selected] : groups;
  const total = new Set(visible.flatMap((group) => group.products.map((product) => product.slug))).size;

  return (
    <>
      <PageHead
        label="( Browse by collection )"
        title="Collection"
        lead={selected?.description || seo?.excerpt?.trim() || "Discover every collection below. Each edit brings together the products filed in that collection."}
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
