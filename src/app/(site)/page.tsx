import { Hero } from "@/components/sections/Hero";
import { NewArrivals } from "@/components/sections/NewArrivals";
import { Categories } from "@/components/sections/Categories";
import { StripMarquee } from "@/components/sections/StripMarquee";
import { Editorial } from "@/components/sections/Editorial";
import { Bestsellers } from "@/components/sections/Bestsellers";
import { Process } from "@/components/sections/Process";
import { Reviews } from "@/components/sections/Reviews";
import { Lookbook } from "@/components/sections/Lookbook";
import { Journal } from "@/components/sections/Journal";
import { Instagram } from "@/components/sections/Instagram";
import { NextDrop } from "@/components/sections/NextDrop";
import { Newsletter } from "@/components/sections/Newsletter";
import { getBestsellerProducts } from "@/lib/cms";

export default async function Home() {
  const bestsellerProducts = await getBestsellerProducts();

  return (
    <>
      <Hero />
      <NewArrivals />
      <Categories />
      <StripMarquee />
      <Editorial />
      <Bestsellers products={bestsellerProducts} />
      <Process />
      <Reviews />
      <Lookbook />
      <Journal />
      <Instagram />
      <NextDrop />
      <Newsletter />
    </>
  );
}
