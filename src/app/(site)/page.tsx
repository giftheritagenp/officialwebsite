import type { Metadata } from "next";
import { Hero } from "@/components/sections/Hero";
import { Statement } from "@/components/sections/Statement";
import { NewArrivals } from "@/components/sections/NewArrivals";
import { Categories, type CategoryCard } from "@/components/sections/Categories";
import { StripMarquee } from "@/components/sections/StripMarquee";
import { Bestsellers } from "@/components/sections/Bestsellers";
import { Process } from "@/components/sections/Process";
import { Reviews } from "@/components/sections/Reviews";
import { Journal } from "@/components/sections/Journal";
import { Instagram } from "@/components/sections/Instagram";
import { GiftingCTA } from "@/components/sections/GiftingCTA";
import { getHomepageTestimonials } from "@/lib/cms";
import { getHomepageSocialImages } from "@/lib/social-content";
import { getFeaturedProducts, getCmsProducts, getProductGroups } from "@/lib/grouped-catalogue";
import { getJournalArticles } from "@/lib/seo-content";
import { pageMetadata } from "@/lib/seo-metadata";
import { homeGraph, JsonLd } from "@/lib/structured-data";

const PLACEHOLDER = "/images/product-placeholder.svg";

export const metadata: Metadata = pageMetadata({
  path: "/",
  title: "Buy Gifts in Nepal Online | Gift Heritage Nepal",
  description: "Buy gifts in Nepal online from Gift Heritage Nepal: handcrafted candles, gift sets, jars, bowls and souvenirs from Bhaktapur for every occasion.",
});

export default async function Home() {
  const [products, featured, collectionGroups, journalArticles, testimonials, socialImages] = await Promise.all([
    getCmsProducts(), getFeaturedProducts(), getProductGroups("collection"),
    getJournalArticles(), getHomepageTestimonials(), getHomepageSocialImages(),
  ]);

  const categoryCards: CategoryCard[] = collectionGroups.map((group) => ({
    slug: group.slug,
    title: group.title,
    desc: group.description,
    img: group.image ?? PLACEHOLDER,
  }));

  return (
    <>
      <JsonLd graph={homeGraph()} />
      <Hero />
      <Statement />
      <NewArrivals products={products.slice(0, 5)} />
      <Categories categories={categoryCards} />
      <StripMarquee />
      <Bestsellers products={featured} />
      <Process />
      <Reviews reviews={testimonials} />
      <Journal articles={journalArticles} />
      <Instagram tiles={socialImages} />
      <GiftingCTA />
    </>
  );
}
