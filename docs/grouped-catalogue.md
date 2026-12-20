# Collection and Occasions directories

`/collection` and `/occasions` read their sections from the live Payload database, rather than reusing the flat Shop product list. The section order follows category creation order.

- **Collections:** Add a record under **Catalogue → Collections** (for example, Small Bundle Set, Medium Bundle Set or Premium Bundle Set). On each product's **Gifting → Collections** field, select every section where it belongs. A product can appear in more than one collection.
- **Occasions:** Add a record under **Catalogue → Occasions**. On the product's **Gifting → Occasion** field, select its occasion. The current schema supports one primary occasion per product.
- Only assigned products appear in a group. Empty categories stay visible with an explicit empty state. Products without a collection/occasion assignment are not silently inserted into one.
- All products are CMS records: each card shows the CMS title, price and original uploaded photos (not reduced `card` sizes), with a neutral card placeholder until a photo is uploaded. Their `/shop/[slug]` detail page plays original uploaded video files in gallery order alongside the photos; the bag works and checkout resolves the price from Payload on the server, not from the browser's cart snapshot.
- Without a reachable database the directories render empty — nothing is filled with pretend categories or demo products.

The old editorial landing pages under `/collections/…` permanently redirect to the matching `/collection?category=…` view. To verify the rendered sections against the current backend records and product relationships at phone, tablet and desktop widths, run `BASE_URL=http://localhost:3000 npm run qa` against a running build (the sitemap-driven sweep covers the directories).
