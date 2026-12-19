export type Capture = {
  src: string;
  alt: string;
  width: number;
  height: number;
  kind: "current" | "historical" | "illustrative";
  mobile?: boolean;
};

export type TourView = {
  id: string;
  label: string;
  caption: string;
  capture: Capture;
};

export type TourSection = {
  label: string;
  group: "primary" | "more";
  adminPath: string;
  summary: string;
  points: string[];
  views: TourView[];
};

// Current captures come from an isolated Payload database containing only
// synthetic @example.invalid contacts and disposable @invalid.test staff.
// They are static files, not a connection to this visitor's admin or CRM.
const current = (file: string, alt: string, height = 960, width = 1440): Capture => ({
  src: `/admin-preview/${file}.png`, alt, width, height, kind: "current",
});

// Earlier CMS captures are examples of the former interface, not a current
// backend state. Only non-sensitive examples are included in the tour.
const historical = (file: string, alt: string, height = 1000): Capture => ({
  src: `/admin-preview/${file}.jpg`, alt, width: 1440, height, kind: "historical",
});

// The order of these primary sections mirrors AdminNav: Home → Products →
// Orders → Discounts → Collections → Occasions → Media → Payment Proofs → CRM →
// Blog → Announcements → Code Snippets → Users. The other tools remain reachable.
export const TOUR_SECTIONS: TourSection[] = [
  {
    label: "Home", group: "primary", adminPath: "/admin",
    summary: "The working admin opens on a daily overview of the store, with the things that need attention close at hand.",
    points: ["Revenue, orders, products and average order at a glance.", "A 14-day performance chart and top products.", "Recent orders, low-stock items and discount shortcuts."],
    views: [
      { id: "home", label: "Dashboard", caption: "Four synthetic orders and an empty demo catalogue shape this snapshot. These totals are not store performance.", capture: current("20-home", "Current Payload admin home with store performance cards and synthetic orders") },
      { id: "sidebar", label: "Sidebar order", caption: "CRM is collapsed to show the 13 primary destinations, with Blog immediately below it. The underlying CRM figures are synthetic.", capture: current("16-sidebar-order", "Current backend sidebar from Home through CRM, Blog, Announcements, Code Snippets and Users", 1000) },
    ],
  },
  {
    label: "Products", group: "primary", adminPath: "/admin/collections/products",
    summary: "Everything in the catalogue lives here: merchandising, pricing, stock and the fields that drive each product page.",
    points: ["Manage SKUs, prices, stock, variants and original media.", "Write product stories and on-page search metadata.", "Assign occasions and collections, or feature a bestseller in Gifting."],
    views: [
      { id: "products", label: "Catalogue", caption: "The current product list is empty in this isolated demo. That does not describe the live catalogue.", capture: current("21-products", "Current Products list in an empty local demo database") },
      { id: "products-editor", label: "Product form", caption: "A current blank product form. The fields and save buttons shown are pixels here; this tour cannot create a product.", capture: current("40-products-editor", "Current blank Payload product form with product name, SKU and metadata fields") },
      { id: "products-gifting-current", label: "Gifting tab", caption: "The current blank Gifting tab connects products to occasions and collections, and controls the bestseller rail. This image cannot change those settings.", capture: current("45-products-gifting", "Current blank product Gifting tab with occasion, collections and bestseller fields") },
      { id: "products-example", label: "Earlier example", caption: "Historical CMS capture of a populated catalogue. Its data and sidebar are not a current view.", capture: historical("02-products", "Historical Products list with example records and an older sidebar") },
      { id: "products-gifting", label: "Earlier Gifting tab", caption: "Historical CMS capture showing occasion, collection and bestseller fields. The sidebar and example values may differ today.", capture: historical("04-product-gifting", "Historical product Gifting tab with example category fields") },
    ],
  },
  {
    label: "Orders", group: "primary", adminPath: "/admin/collections/orders",
    summary: "Follow orders from checkout through fulfilment without confusing an uploaded transfer receipt with a verified payment.",
    points: ["Review order number, total, payment method and status.", "Inspect the line items, delivery details, discount and delivery fee.", "Check a bank-transfer proof before marking a payment verified."],
    views: [
      { id: "orders", label: "Order list", caption: "These four orders and their customer names are synthetic test records, not real purchasers.", capture: current("22-orders", "Current Orders list containing only four synthetic demo orders") },
      { id: "orders-detail", label: "Order detail", caption: "A synthetic order’s contact and delivery fields in the current admin. The form in this image cannot be edited from the tour.", capture: current("42-order-detail", "Current synthetic order detail with contact, delivery and payment fields") },
      { id: "orders-items", label: "Items & totals", caption: "Illustrative, unsaved form draft: a blank item row was opened only to show its fields. The totals below come from a synthetic order; no row was saved.", capture: { ...current("44-order-items", "Current order editor with an unsaved illustrative item row and synthetic totals"), kind: "illustrative" } },
    ],
  },
  {
    label: "Discounts", group: "primary", adminPath: "/admin/collections/discounts",
    summary: "Discount codes are validated on the server when a shopper checks out.",
    points: ["Choose percentage or fixed-amount reductions.", "Set a minimum order, usage limit or expiry date.", "Toggle codes on or off and review their usage count."],
    views: [
      { id: "discounts", label: "Discount list", caption: "No codes are present in the isolated demo. This is not a live list of available offers.", capture: current("23-discounts", "Current empty Discounts collection in the local demo") },
      { id: "discounts-editor", label: "Code fields", caption: "A current blank code form; its inputs and save button are part of a non-interactive screenshot.", capture: current("43-discounts-editor", "Current blank discount form showing code, type, value and limit fields") },
    ],
  },
  {
    label: "Collections", group: "primary", adminPath: "/admin/collections/product-collections",
    summary: "Collections are the named sections of the public Collection page, not an alternate copy of the product catalogue.",
    points: ["Give each collection a title, URL slug and description.", "Choose an optional section image.", "Assign products to a collection in each product’s Gifting tab."],
    views: [{ id: "collections", label: "Collection list", caption: "This local demo has no collections. The working admin may have different records.", capture: current("24-collections", "Current empty Collections list in the isolated demo") }],
  },
  {
    label: "Occasions", group: "primary", adminPath: "/admin/collections/occasions",
    summary: "Occasions organise the public gifting directory around the moment a gift is given.",
    points: ["Create the sections shown on the Occasions page.", "Manage each occasion’s title, slug and description.", "Connect a product to an occasion in its Gifting tab."],
    views: [{ id: "occasions", label: "Occasion list", caption: "This is an empty local demo list, not a count of live occasion categories.", capture: current("25-occasions", "Current empty Occasions list in the isolated demo") }],
  },
  {
    label: "Media", group: "primary", adminPath: "/admin/collections/media",
    summary: "A reusable library for public storefront images and video. Private bank-transfer receipts belong in Payment Proofs instead.",
    points: ["Upload original product photos and videos.", "Reuse files across products and collection sections.", "Add required alt text to each uploaded file."],
    views: [{ id: "media", label: "Media library", caption: "No media files were added to this isolated demo. Never upload payment receipts here.", capture: current("26-media", "Current empty Media collection in the isolated demo") }],
  },
  {
    label: "Payment Proofs", group: "primary", adminPath: "/admin/collections/payment-proofs",
    summary: "Bank-transfer proof uploads are kept outside the public media library and readable only by signed-in staff.",
    points: ["Review an uploaded image or PDF against its order.", "Check the amount and recipient before verifying payment.", "Keep receipts in the restricted Payment Proofs collection."],
    views: [{ id: "payment-proofs", label: "Proof list", caption: "This safe demo has no receipts; no customer proof files are published in the tour.", capture: current("27-payment-proofs", "Current empty staff-only Payment Proofs collection") }],
  },
  {
    label: "CRM", group: "primary", adminPath: "/admin/crm",
    summary: "Customer journey, opt-in recovery and delivery safeguards share one CRM section in the working backend.",
    points: ["Acquisition and retention segments follow non-cancelled placed orders.", "Saved-bag recovery is opt-in; consent is tracked separately from purchases.", "Providers, retries and privacy operations have explicit server-side safety gates."],
    views: [
      { id: "crm", label: "Overview", caption: "Funnel counts, queue status and readiness come from a synthetic local database. No Twenty or Loops provider was contacted.", capture: current("10-crm-overview", "Current CRM overview with synthetic funnel counts and Not ready for live CRM status") },
      { id: "crm-acquisition", label: "Acquisition funnel", caption: "Filtered Customers list with one synthetic example.invalid buyer with one non-cancelled placed order. No marketing opt-in is implied.", capture: current("11-crm-acquisition", "Current Acquisition funnel filter with one reserved-domain demo contact") },
      { id: "crm-retention", label: "Retention funnel", caption: "The synthetic customer here has three non-cancelled placed orders. Marketing consent is independent of this segment.", capture: current("12-crm-retention", "Current Retention funnel filter with one reserved-domain demo contact") },
      { id: "crm-customers", label: "All customers", caption: "This local list contains only two synthetic buyer records. Customer details in the working admin remain private.", capture: current("30-crm-customers", "Current Customers list with two synthetic demo buyers") },
      { id: "crm-saved-bags", label: "Saved bags", caption: "The demo has no saved bags; recovery can only use bags from people who explicitly opted in.", capture: current("31-crm-saved-bags", "Current empty Saved Carts list in the isolated demo") },
      { id: "crm-delivery", label: "Delivery queue", caption: "Six synthetic Twenty events are pending locally, not sent. Attempts and next-run times are visible to staff.", capture: current("13-crm-deliveries", "Current CRM event queue with synthetic pending, unsent entries") },
      { id: "crm-readiness", label: "Readiness & setup", caption: "The demo deliberately reports Not ready for live CRM. Provider credentials and delivery workers are not enabled for these captures.", capture: current("32-crm-readiness", "Current CRM readiness panel reporting provider integrations off") },
      { id: "crm-recovery", label: "Queue recovery", caption: "The real admin has guarded preview/backfill and single-event requeue controls. They cannot be operated from this screenshot.", capture: current("14-crm-recovery", "Current CRM recovery panel with guarded preview and retry controls") },
      { id: "crm-privacy", label: "Privacy procedure", caption: "A separate admin-only export/erase procedure is documented here; this tour makes no requests to it.", capture: current("33-crm-privacy", "Current CRM privacy guidance with no customer data", 257, 1085) },
      { id: "crm-mobile", label: "Phone drawer", caption: "The same CRM section is reachable inside Payload’s mobile drawer. This is the admin menu, not the storefront navigation.", capture: { ...current("15-crm-mobile-menu", "Current phone-width Payload admin drawer with CRM submenu", 844, 390), mobile: true } },
    ],
  },
  {
    label: "Blog", group: "primary", adminPath: "/admin/collections/blog-posts",
    summary: "The journal is managed from Blog, directly beneath CRM in the working backend sidebar.",
    points: ["Draft and publish journal articles with their own URLs.", "Edit article text, category and reading time.", "Set search/social metadata and mark concept imagery as illustrative."],
    views: [
      { id: "blog", label: "Post list", caption: "This isolated demo has no blog posts; it does not reflect what is published on the live site.", capture: current("28-blog", "Current empty Blog posts list under CRM in the admin sidebar") },
      { id: "blog-editor", label: "Post form", caption: "A current blank draft form. The save control visible in the image cannot publish anything from the tour.", capture: current("41-blog-editor", "Current blank journal article form with title, slug and publishing fields") },
    ],
  },
  {
    label: "Announcements", group: "primary", adminPath: "/admin/collections/announcements",
    summary: "Manage the short messages shown in the bar at the top of the storefront.",
    points: ["Write the message and an optional link.", "Choose which announcements are active.", "Use their order value to decide which appears first."],
    views: [{ id: "announcements", label: "Announcement list", caption: "The isolated demo has no announcements; the storefront may use other content.", capture: current("29-announcements", "Current empty Announcements collection in the local demo") }],
  },
  {
    label: "Code Snippets", group: "primary", adminPath: "/admin/globals/code-snippets",
    summary: "Staff can manage optional site-wide code injection in three explicit positions. Treat changes here as sensitive.",
    points: ["Head: verification tags, base analytics or preload hints.", "Body: tag managers or noscript fallbacks.", "Footer: deferred scripts; each block has its own enable switch."],
    views: [
      { id: "code-snippets", label: "Snippet fields", caption: "Current local demo settings. Any text boxes or switches visible here are just part of an image.", capture: current("34-code-snippets", "Current Code snippets global with head, body and footer fields", 960) },
      { id: "code-snippets-example", label: "Earlier example", caption: "Historical CMS capture with illustrative sample snippets. They are pixels, not scripts running on this page.", capture: historical("07-snippets", "Historical Code snippets editor with example, non-executed tags", 1231) },
    ],
  },
  {
    label: "Users", group: "primary", adminPath: "/admin/collections/users",
    summary: "The authenticated backend separates staff access from public browsing of this read-only tour.",
    points: ["See accounts permitted to sign in to Payload.", "Admins manage roles; staff can edit only their own profiles.", "The public tour never reveals passwords or a live account list."],
    views: [{ id: "users", label: "Staff list", caption: "Only disposable @invalid.test test accounts appear in this screenshot, never production staff.", capture: current("35-users", "Current Users list containing disposable invalid.test staff only") }],
  },
  {
    label: "Testimonials", group: "more", adminPath: "/admin/collections/testimonials",
    summary: "Editor-managed customer quotes appear in the storefront’s reviews section.",
    points: ["Add a customer name and the product they bought.", "Choose a rating and concise quote.", "Publish only genuine, permissioned customer feedback."],
    views: [{ id: "testimonials", label: "Review list", caption: "No testimonials were created in the isolated demo; no customer quote is fabricated for the tour.", capture: current("36-testimonials", "Current empty Testimonials collection in the isolated demo") }],
  },
  {
    label: "Store settings", group: "more", adminPath: "/admin/globals/store-settings",
    summary: "Store-wide configuration lives here, separate from individual products, posts and orders.",
    points: ["Choose announcement-bar behaviour and shipping fees.", "Keep the support email current.", "Bank transfer remains unavailable until a verified QR and matching account replace the sample details."],
    views: [{ id: "store-settings", label: "Settings", caption: "Current local demo settings only. No bank account or customer payment data is revealed here.", capture: current("37-store-settings", "Current Store settings global with announcement and delivery controls") }],
  },
  {
    label: "Collection page", group: "more", adminPath: "/admin/globals/collection-page",
    summary: "Edit the SEO and introduction for the parent /collection page; its individual sections still live under Collections.",
    points: ["Manage the parent page’s search title and description.", "Set social sharing metadata.", "Edit collection records separately under Collections."],
    views: [{ id: "collection-page", label: "Page settings", caption: "A current empty local settings form; it is not an editable form in the tour.", capture: current("38-collection-page", "Current Collection page global showing parent-page metadata fields") }],
  },
  {
    label: "Occasions page", group: "more", adminPath: "/admin/globals/occasions-page",
    summary: "Edit the SEO and introduction for the parent /occasions page; its individual categories still live under Occasions.",
    points: ["Manage the parent page’s search title and description.", "Set social sharing metadata.", "Edit occasion records separately under Occasions."],
    views: [{ id: "occasions-page", label: "Page settings", caption: "A current empty local settings form; it is not an editable form in the tour.", capture: current("39-occasions-page", "Current Occasions page global showing parent-page metadata fields") }],
  },
];

export function findTourView(id: unknown) {
  if (typeof id === "string") {
    for (const section of TOUR_SECTIONS) {
      const view = section.views.find((item) => item.id === id);
      if (view) return { section, view };
    }
  }
  return { section: TOUR_SECTIONS[0], view: TOUR_SECTIONS[0].views[0] };
}
