import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHead } from "@/components/layout/PageHead";
import { GroupedCatalogue } from "@/components/ui/GroupedCatalogue";
import { brand } from "@/data/home";
import { getProductGroups } from "@/lib/grouped-catalogue";
import { getDirectorySeo } from "@/lib/seo-content";
import { pageMetadata } from "@/lib/seo-metadata";
import { itemList, JsonLd, pageGraph } from "@/lib/structured-data";
import styles from "../inner.module.css";

type Search = { category?: string | string[] };
const fallbackLead = "Discover every collection below. Each edit brings together the products filed in that collection.";

function selection(category: Search["category"], groups: Awaited<ReturnType<typeof getProductGroups>>) {
  const slug = Array.isArray(category) ? category[0] : category;
  return groups.find((group) => group.slug === slug);
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<Search> }): Promise<Metadata> {
  const [{ category }, groups, seo] = await Promise.all([
    searchParams, getProductGroups("collection"), getDirectorySeo("collection"),
  ]);
  const selected = selection(category, groups);
  const view = selected && `/collection?category=${encodeURIComponent(selected.slug)}`;
  // A category with products is a page of its own, canonical to itself. An
  // empty one stays canonical to the parent until it has something to show.
  const ownPage = selected?.products.length ? view : undefined;
  return pageMetadata({
    // Category records do not have their own SEO form. Their visible title and
    // description supply the share text; robots settings follow the parent.
    // A parent's featured photo may depict an entirely different category.
    seo: selected ? {
      canonicalUrl: ownPage ? null : seo?.canonicalUrl, noIndex: seo?.noIndex, noFollow: seo?.noFollow,
    } : seo,
    path: ownPage ?? "/collection",
    socialPath: view,
    title: selected ? `${selected.title} in Nepal — ${brand.name}` : `Collection — ${brand.name}`,
    description: selected
      ? selected.description?.trim() || `Explore the ${selected.title} collection.`
      : "Explore Gift Heritage Nepal products arranged by their collections, from gift bundles to handmade favourites.",
  });
}

async function Results({ searchParams }: { searchParams: Promise<Search> }) {
  const [{ category }, groups, seo] = await Promise.all([
    searchParams, getProductGroups("collection"), getDirectorySeo("collection"),
  ]);
  const selected = selection(category, groups);
  const visible = selected ? [selected] : groups;
  const total = new Set(visible.flatMap((group) => group.products.map((product) => product.slug))).size;
  const path = selected ? `/collection?category=${encodeURIComponent(selected.slug)}` : "/collection";
  const lead = selected
    ? selected.description?.trim() || `Explore the ${selected.title} collection.`
    : seo?.excerpt?.trim() || fallbackLead;
  const links = selected
    ? selected.products.map((product) => ({ name: product.name, path: `/shop/${product.slug}` }))
    : groups.map((group) => ({ name: group.title, path: `/collection?category=${encodeURIComponent(group.slug)}` }));

  return (
    <>
      <JsonLd graph={pageGraph({
        path, name: selected?.title || "Collection", description: lead, kind: "CollectionPage",
        parents: selected ? [{ name: "Collection", path: "/collection" }] : [],
        mainEntity: itemList(path, links),
      })} />
      <PageHead
        label="( Browse by collection )"
        title="Collection"
        lead={lead}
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
