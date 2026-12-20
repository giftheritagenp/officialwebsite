import { brand } from "@/data/home";
import { SITE_URL } from "@/lib/site-url";

const href = (path: string) => new URL(path, SITE_URL).href;

const llmsTxt = `# ${brand.name}

> ${brand.legal} is a gifting and lifestyle studio based in ${brand.city}, Nepal. It makes hand-poured candles and cold-process soaps, and curates aesthetic bowls, premium candle jars, warm lighting and heavyweight apparel. Orders are wrapped by hand.

## Store
- [Home](${href("/")}): official website and storefront.
- [Shop](${href("/shop")}): browse current products; product pages show current prices and availability.
- [Collection](${href("/collection")}): explore the current curated collection.
- [Occasions](${href("/occasions")}): browse gifts grouped by occasion.

## Brand and journal
- [About ${brand.name}](${href("/about")}): studio, craft and product background.
- [Journal](${href("/journal")}): published stories and notes from the brand.

## Help and policies
- [Help](${href("/help")}): delivery, returns and order support information.
- [Contact](${href("/contact")}): contact the Bhaktapur studio at ${brand.email}.
- [Privacy policy](${href("/legal/privacy")}): how customer information is handled.
- [Terms and conditions](${href("/legal/terms")}): purchase, payment, delivery and return terms.

## Discovery
- [XML sitemap](${href("/sitemap.xml")}): indexable public pages, products and published journal entries.
- [Robots.txt](${href("/robots.txt")}): crawler access rules for the website.

## Notes
Product selection, prices and availability can change. Use the live shop and product pages as the current source of truth. Refer to the help and policy pages for current delivery, returns and privacy information.

## Optional
- [Instagram](${brand.instagramUrl}): ${brand.instagramHandle}.
`;

export const dynamic = "force-static";
export const revalidate = 86_400;

export function GET() {
  return new Response(llmsTxt, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
