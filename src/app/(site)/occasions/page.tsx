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

type Search = { occasion?: string | string[] };
const fallbackLead = "Find a gift for the moment. Products appear under the occasion assigned to them in the catalogue.";

function selection(occasion: Search["occasion"], groups: Awaited<ReturnType<typeof getProductGroups>>) {
  const slug = Array.isArray(occasion) ? occasion[0] : occasion;
  return groups.find((group) => group.slug === slug);
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<Search> }): Promise<Metadata> {
  const [{ occasion }, groups, seo] = await Promise.all([
    searchParams, getProductGroups("occasion"), getDirectorySeo("occasions"),
  ]);
  const selected = selection(occasion, groups);
  const view = selected && `/occasions?occasion=${encodeURIComponent(selected.slug)}`;
  // An occasion with products is a page of its own, canonical to itself. An
  // empty one stays canonical to the parent until it has something to show.
  const ownPage = selected?.products.length ? view : undefined;
  // "Christmas" reads as "Christmas Gifts"; don't repeat a word already there.
  const subject = selected && (/\bgifts?\b/i.test(selected.title) ? selected.title : `${selected.title} Gifts`);
  return pageMetadata({
    // A parent's featured photo may depict an entirely different occasion.
    seo: selected ? {
      canonicalUrl: ownPage ? null : seo?.canonicalUrl, noIndex: seo?.noIndex, noFollow: seo?.noFollow,
    } : seo,
    path: ownPage ?? "/occasions",
    socialPath: view,
    title: selected ? `${subject} in Nepal — ${brand.name}` : `Occasions — ${brand.name}`,
    description: selected
      ? selected.description?.trim() || `Explore gifts for ${selected.title}.`
      : "Discover thoughtful gifts grouped by occasion at Gift Heritage Nepal.",
  });
}

async function Results({ searchParams }: { searchParams: Promise<Search> }) {
  const [{ occasion }, groups, seo] = await Promise.all([
    searchParams, getProductGroups("occasion"), getDirectorySeo("occasions"),
  ]);
  const selected = selection(occasion, groups);
  const visible = selected ? [selected] : groups;
  const total = new Set(visible.flatMap((group) => group.products.map((product) => product.slug))).size;
  const path = selected ? `/occasions?occasion=${encodeURIComponent(selected.slug)}` : "/occasions";
  const lead = selected
    ? selected.description?.trim() || `Explore gifts for ${selected.title}.`
    : seo?.excerpt?.trim() || fallbackLead;
  const links = selected
    ? selected.products.map((product) => ({ name: product.name, path: `/shop/${product.slug}` }))
    : groups.map((group) => ({ name: group.title, path: `/occasions?occasion=${encodeURIComponent(group.slug)}` }));

  return (
    <>
      <JsonLd graph={pageGraph({
        path, name: selected?.title || "Occasions", description: lead, kind: "CollectionPage",
        parents: selected ? [{ name: "Occasions", path: "/occasions" }] : [],
        mainEntity: itemList(path, links),
      })} />
      <PageHead
        label="( Gift by occasion )"
        title="Occasions"
        lead={lead}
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
