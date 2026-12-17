import config from "@payload-config";
import Link from "next/link";
import { getPayload } from "payload";
import React from "react";

import styles from "./Dashboard.module.css";

const money = (value: number) => `Rs ${Math.round(value).toLocaleString("en-IN")}`;

const STATUS_LABEL: Record<string, string> = {
  pending: "Pending",
  paid: "Paid",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/**
 * The admin home. Deliberately shaped like Shopify's dashboard: a greeting,
 * four KPI cards, recent orders, and the two lists that need action (low stock,
 * discount codes) — everything an owner checks first thing.
 */
export async function Dashboard() {
  const payload = await getPayload({ config });

  const [orders, products, discounts, lowStock, unpaid] = await Promise.all([
    payload.find({ collection: "orders", limit: 200, sort: "-createdAt", depth: 0 }),
    payload.find({ collection: "products", limit: 200, depth: 0 }),
    payload.find({ collection: "discounts", limit: 10, sort: "-updatedAt", depth: 0 }),
    // One condition per field: the SQLite adapter rejects two paths on `stock`.
    // Out-of-stock items are filtered out below so "low stock" means reorder soon.
    payload.find({
      collection: "products",
      limit: 20,
      depth: 0,
      where: { "pricing.stock": { less_than_equal: 10 } },
      sort: "pricing.stock",
    }),
    payload.find({
      collection: "orders",
      limit: 5,
      depth: 0,
      sort: "-createdAt",
      where: { status: { equals: "pending" } },
    }),
  ]);

  // No Date() on the server: the admin view is prerender-checked, so anything
  // time-dependent is computed from the data itself or on the client.
  const allRevenue = orders.docs.reduce((sum, o) => sum + (o.total ?? 0), 0);

  const lowStockDocs = lowStock.docs
    .filter((doc) => (doc.pricing?.stock ?? 0) > 0)
    .sort((a, b) => (a.pricing?.stock ?? 0) - (b.pricing?.stock ?? 0))
    .slice(0, 5);

  // ---- analytics: last 14 days of revenue, and what actually sold ----------
  const now = new Date();
  const DAYS = 14;
  const buckets = Array.from({ length: DAYS }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (DAYS - 1 - index));
    return { date, total: 0, orders: 0 };
  });
  for (const order of orders.docs) {
    const created = new Date(order.createdAt);
    created.setHours(0, 0, 0, 0);
    const bucket = buckets.find((b) => b.date.getTime() === created.getTime());
    if (bucket) {
      bucket.total += order.total ?? 0;
      bucket.orders += 1;
    }
  }
  const peak = Math.max(1, ...buckets.map((b) => b.total));
  const windowRevenue = buckets.reduce((sum, b) => sum + b.total, 0);

  const sold = new Map<string, { title: string; units: number; revenue: number }>();
  for (const order of orders.docs) {
    for (const item of order.items ?? []) {
      const entry = sold.get(item.title) ?? { title: item.title, units: 0, revenue: 0 };
      entry.units += item.quantity ?? 0;
      entry.revenue += (item.price ?? 0) * (item.quantity ?? 0);
      sold.set(item.title, entry);
    }
  }
  const topProducts = [...sold.values()].sort((a, b) => b.units - a.units).slice(0, 4);

  const today = now.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const stats = [
    { label: "Revenue", value: money(allRevenue), sub: "across all orders" },
    { label: "Orders", value: String(orders.totalDocs), sub: `${unpaid.totalDocs} awaiting action` },
    { label: "Products", value: String(products.totalDocs), sub: `${lowStockDocs.length} low on stock` },
    { label: "Average order", value: orders.totalDocs ? money(allRevenue / orders.totalDocs) : money(0), sub: "all time" },
  ];

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>
            {today}
          </p>
          <h1 className={styles.title}>Good to see you</h1>
          <p className={styles.subtitle}>
            Gift Heritage Nepal — {products.totalDocs} products live, {orders.totalDocs} orders
            placed.
          </p>
        </div>
        <div className={styles.actions}>
          <Link className={styles.ghostButton} href="/" target="_blank">
            View storefront ↗
          </Link>
          <Link className={styles.primaryButton} href="/admin/collections/products/create">
            Add product
          </Link>
        </div>
      </header>

      <section className={styles.stats} aria-label="Store performance">
        {stats.map((stat) => (
          <article key={stat.label} className={styles.statCard}>
            <p className={styles.statLabel}>{stat.label}</p>
            <p className={styles.statValue}>{stat.value}</p>
            <p className={styles.statSub}>{stat.sub}</p>
          </article>
        ))}
      </section>

      <section className={styles.analytics} aria-label="Performance">
        <div className={styles.panel}>
          <div className={styles.panelHead}>
            <h2 className={styles.panelTitle}>Performance — last 14 days</h2>
            <span className={styles.panelMeta}>{money(windowRevenue)}</span>
          </div>
          <div className={styles.chart} role="img" aria-label={`Revenue for the last 14 days, totalling ${money(windowRevenue)}`}>
            {buckets.map((bucket) => (
              <div key={bucket.date.toISOString()} className={styles.barCol}>
                <div className={styles.barTrack}>
                  <div
                    className={styles.bar}
                    data-empty={bucket.total === 0 ? "true" : undefined}
                    style={{
                      height:
                        bucket.total === 0
                          ? "3px"
                          : `${Math.max(6, Math.round((bucket.total / peak) * 100))}%`,
                    }}
                    title={`${bucket.date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} — ${money(bucket.total)} across ${bucket.orders} ${bucket.orders === 1 ? "order" : "orders"}`}
                  />
                </div>
                <span className={styles.barLabel}>
                  {bucket.date.toLocaleDateString("en-GB", { day: "numeric" })}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className={styles.panel}>
          <h2 className={styles.panelTitle}>Top products</h2>
          {topProducts.length === 0 ? (
            <p className={styles.empty}>Sales will rank here once orders arrive.</p>
          ) : (
            <ul className={styles.topList}>
              {topProducts.map((product) => (
                <li key={product.title} className={styles.topItem}>
                  <span className={styles.itemTitle}>{product.title}</span>
                  <span className={styles.itemMeta}>
                    {product.units} sold · {money(product.revenue)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <div className={styles.columns}>
        <section className={styles.panel} aria-labelledby="recent-orders">
          <div className={styles.panelHead}>
            <h2 id="recent-orders" className={styles.panelTitle}>
              Recent orders
            </h2>
            <Link className={styles.link} href="/admin/collections/orders">
              View all
            </Link>
          </div>

          {orders.docs.length === 0 ? (
            <p className={styles.empty}>
              No orders yet. They arrive here as soon as someone checks out on the storefront.
            </p>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Order</th>
                  <th scope="col">Customer</th>
                  <th scope="col">Status</th>
                  <th scope="col" className={styles.numeric}>
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {orders.docs.slice(0, 6).map((order) => (
                  <tr key={order.id}>
                    <td>
                      <Link className={styles.link} href={`/admin/collections/orders/${order.id}`}>
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td>{order.customerName}</td>
                    <td>
                      <span className={styles.badge} data-status={order.status ?? "pending"}>
                        {STATUS_LABEL[order.status ?? "pending"]}
                      </span>
                    </td>
                    <td className={styles.numeric}>{money(order.total ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <aside className={styles.side}>
          <section className={styles.panel} aria-labelledby="low-stock">
            <div className={styles.panelHead}>
              <h2 id="low-stock" className={styles.panelTitle}>
                Low stock
              </h2>
              <Link className={styles.link} href="/admin/collections/products">
                Manage
              </Link>
            </div>
            {lowStockDocs.length === 0 ? (
              <p className={styles.empty}>Everything is comfortably in stock.</p>
            ) : (
              <ul className={styles.list}>
                {lowStockDocs.map((product) => (
                  <li key={product.id} className={styles.listItem}>
                    <Link className={styles.itemTitle} href={`/admin/collections/products/${product.id}`}>
                      {product.title}
                    </Link>
                    <span className={styles.itemMeta}>{product.pricing?.stock} left</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={styles.panel} aria-labelledby="quick-links">
            <h2 id="quick-links" className={styles.panelTitle}>
              Quick actions
            </h2>
            <ul className={styles.quickLinks}>
              <li>
                <Link className={styles.quickLink} href="/admin/collections/products">
                  <span>Products</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </li>
              <li>
                <Link className={styles.quickLink} href="/admin/collections/product-collections">
                  <span>Collections</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </li>
              <li>
                <Link className={styles.quickLink} href="/admin/collections/occasions">
                  <span>Occasions</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </li>
              <li>
                <Link className={styles.quickLink} href="/admin/collections/discounts">
                  <span>Discounts ({discounts.totalDocs})</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </li>
              <li>
                <Link className={styles.quickLink} href="/admin/globals/announcements-flexible">
                  <span>Announcement bar</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </li>
              <li>
                <Link className={styles.quickLink} href="/admin/globals/code-snippets">
                  <span>Code snippets</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
