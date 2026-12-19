import { Hero } from "@/components/sections/Hero";
import { NewArrivals } from "@/components/sections/NewArrivals";
import { Categories } from "@/components/sections/Categories";
import { StripMarquee } from "@/components/sections/StripMarquee";
import { Bestsellers } from "@/components/sections/Bestsellers";
import { Process } from "@/components/sections/Process";
import { Reviews } from "@/components/sections/Reviews";
import { Journal } from "@/components/sections/Journal";
import { Instagram } from "@/components/sections/Instagram";
import { GiftingCTA } from "@/components/sections/GiftingCTA";
import { getBestsellerProducts } from "@/lib/cms";
import { getJournalArticles } from "@/lib/seo-content";

export default async function Home() {
  const [bestsellerProducts, journalArticles] = await Promise.all([getBestsellerProducts(), getJournalArticles()]);

  return (
    <>
      <Hero />
      <NewArrivals />
      <Categories />
      <StripMarquee />
      <Bestsellers products={bestsellerProducts} />
      <Process />
      <Reviews />
      <Journal articles={journalArticles} />
      <Instagram />
      <GiftingCTA />
    </>
  );
}
