import type { CollectionAfterChangeHook, CollectionConfig } from "payload";

const normalizeEmail = (email: string) => email.trim().toLowerCase();

/**
 * Keep the customer directory in sync without breaking the order transaction.
 *
 * Every nested Local API call must receive the hook's `req`. Without it Payload
 * creates independent transactions; on PostgreSQL the follow-up order update
 * cannot see the outer create's uncommitted row and fails with Not Found. The
 * order rolls back while an independent customer write may already have been
 * committed. Passing `req` makes all writes atomic and lets the outer operation
 * be the only one that commits them.
 */
export const syncOrderCustomer: CollectionAfterChangeHook = async ({ doc, req }) => {
  const email = normalizeEmail(doc.customerEmail ?? "");
  if (!email || !doc.customerName) return doc;

  const existing = await req.payload.find({
    collection: "customers",
    where: { email: { equals: email } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    req,
  });
  const contact = { fullName: doc.customerName, email, phone: doc.phone ?? "" };
  const customer = existing.docs[0]
    ? await req.payload.update({
        collection: "customers",
        id: existing.docs[0].id,
        data: contact,
        overrideAccess: true,
        req,
      })
    : await req.payload.create({
        collection: "customers",
        data: contact,
        overrideAccess: true,
        req,
      });
  const linkedCustomerId = typeof doc.customer === "object" && doc.customer
    ? doc.customer.id
    : doc.customer;
  if (String(linkedCustomerId ?? "") !== String(customer.id)) {
    await req.payload.update({
      collection: "orders",
      id: doc.id,
      data: { customer: customer.id },
      overrideAccess: true,
      req,
    });
  }
  return doc;
};

/** Orders placed from the storefront checkout. */
export const Orders: CollectionConfig = {
  slug: "orders",
  admin: {
    useAsTitle: "orderNumber",
    group: "Sales",
    defaultColumns: ["orderNumber", "customerName", "total", "paymentMethod", "status", "createdAt"],
    description: "Every order placed from the storefront, newest first.",
  },
  access: {
    // Orders contain customer contact and address details. The public REST API
    // must not expose them or accept unvalidated orders. Checkout writes through
    // the trusted server-side Local API after validating prices and customer data.
    read: ({ req }) => Boolean(req.user),
    create: ({ req }) => Boolean(req.user),
    update: ({ req }) => Boolean(req.user),
    delete: ({ req }) => Boolean(req.user),
  },
  fields: [
    {
      name: "orderNumber",
      type: "text",
      required: true,
      unique: true,
      admin: { readOnly: true, description: "Generated on creation." },
    },
    {
      type: "row",
      fields: [
        { name: "customerName", type: "text", required: true, label: "Customer name" },
        { name: "customerEmail", type: "email", required: true, index: true, label: "Email" },
      ],
    },
    // A local customer profile is linked automatically after order creation.
    { name: "customer", type: "relationship", relationTo: "customers", admin: { position: "sidebar" } },
    {
      type: "row",
      fields: [
        { name: "phone", type: "text" },
        { name: "city", type: "text" },
      ],
    },
    { name: "preferredDeliveryLocation", type: "text", label: "Preferred delivery location",
      admin: { description: "Area or pickup point requested by the buyer; use the full address and landmark to locate it." } },
    { name: "address", type: "textarea", label: "Full delivery address" },
    { name: "nearbyLandmark", type: "text", label: "Nearby landmark" },
    { name: "deliveryInstructions", type: "textarea", label: "Delivery instructions" },
    {
      name: "items",
      type: "array",
      required: true,
      fields: [
        { name: "product", type: "relationship", relationTo: "products" },
        { name: "title", type: "text", required: true },
        { name: "variant", type: "text", label: "Variant / size" },
        { name: "price", type: "number", required: true },
        { name: "quantity", type: "number", required: true, min: 1, defaultValue: 1 },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "subtotal", type: "number", required: true },
        { name: "discountCode", type: "text" },
        { name: "discountAmount", type: "number", defaultValue: 0 },
      ],
    },
    { name: "shipping", type: "number", defaultValue: 0, label: "Delivery charge" },
    { name: "total", type: "number", required: true },
    {
      name: "paymentMethod",
      type: "select",
      label: "Payment method",
      defaultValue: "cod",
      options: [
        { label: "Cash on delivery", value: "cod" },
        { label: "Online payment (bank transfer)", value: "online" },
      ],
      admin: { position: "sidebar" },
    },
    {
      name: "paymentProof",
      type: "relationship",
      relationTo: "payment-proofs",
      label: "Proof of payment",
      admin: {
        position: "sidebar",
        description: "Uploaded by the customer at checkout. Open it, match the amount, then tick the box below.",
      },
    },
    {
      name: "paymentVerified",
      type: "checkbox",
      label: "Payment verified",
      defaultValue: false,
      admin: { position: "sidebar", condition: (data) => data?.paymentMethod === "online" },
    },
    {
      name: "status",
      type: "select",
      defaultValue: "pending",
      options: [
        { label: "Pending", value: "pending" },
        { label: "Paid", value: "paid" },
        { label: "Packed", value: "packed" },
        { label: "Shipped", value: "shipped" },
        { label: "Delivered", value: "delivered" },
        { label: "Cancelled", value: "cancelled" },
      ],
    },
    { name: "notes", type: "textarea" },
  ],
  hooks: {
    beforeValidate: [
      async ({ data }) => {
        if (data && !data.orderNumber) {
          data.orderNumber = `GHN-${Date.now().toString(36).toUpperCase().slice(-6)}`;
        }
        // Guest checkout already does this; apply the same identity key to
        // staff/imported order edits before the customer directory sync.
        if (data && typeof data.customerEmail === "string") {
          data.customerEmail = normalizeEmail(data.customerEmail);
        }
        return data;
      },
    ],
    afterChange: [syncOrderCustomer],
  },
};
