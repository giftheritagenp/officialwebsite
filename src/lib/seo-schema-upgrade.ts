import type { SQLiteAdapter } from "@payloadcms/db-sqlite";

/** Additive upgrade for existing SQLite storefronts. Payload's schema push only
 * runs in development; production must not rely on it (or run a destructive
 * full-schema push). These statements match the schema generated for the SEO
 * fields in Products, BlogPosts and the two page globals. Each step is guarded
 * so partially upgraded/previously upgraded databases are safe to restart.
 * Back up the database before any deployment, as with every schema change. */
export async function upgradeSeoSchema(adapter: SQLiteAdapter): Promise<void> {
  const tx = await adapter.client.transaction("write");
  try {
    const products = await tx.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'products'");
    if (!products.rows.length) {
      throw new Error("An existing Payload database is required. Initialise the CMS before applying the SEO upgrade.");
    }

    const columns = async (table: string) => new Set((await tx.execute(`PRAGMA table_info('${table}')`))
      .rows.map((row) => String(row.name)));
    const productColumns = await columns("products");
    for (const [column, definition] of Object.entries({
      meta_meta_keywords: "text",
      meta_canonical_url: "text",
      meta_featured_image_id: "integer REFERENCES media(id) ON DELETE SET NULL",
      meta_no_index: "integer DEFAULT false",
      meta_no_follow: "integer DEFAULT false",
      meta_social_title: "text",
      meta_social_description: "text",
    })) {
      if (!productColumns.has(column)) await tx.execute(`ALTER TABLE products ADD COLUMN ${column} ${definition}`);
    }
    await tx.execute("CREATE INDEX IF NOT EXISTS products_meta_meta_featured_image_idx ON products (meta_featured_image_id)");

    await tx.execute(`CREATE TABLE IF NOT EXISTS blog_posts (
      id integer PRIMARY KEY NOT NULL,
      title text NOT NULL,
      slug text NOT NULL,
      status text DEFAULT 'draft' NOT NULL,
      published_at text,
      category text DEFAULT 'Journal',
      read_time text,
      body text,
      concept_image integer DEFAULT false,
      meta_meta_title text,
      meta_meta_description text,
      meta_excerpt text,
      meta_meta_keywords text,
      meta_canonical_url text,
      meta_featured_image_id integer REFERENCES media(id) ON DELETE SET NULL,
      meta_no_index integer DEFAULT false,
      meta_no_follow integer DEFAULT false,
      meta_social_title text,
      meta_social_description text,
      updated_at text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
      created_at text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
    )`);
    for (const index of [
      "CREATE UNIQUE INDEX IF NOT EXISTS blog_posts_slug_idx ON blog_posts (slug)",
      "CREATE INDEX IF NOT EXISTS blog_posts_meta_meta_featured_image_idx ON blog_posts (meta_featured_image_id)",
      "CREATE INDEX IF NOT EXISTS blog_posts_updated_at_idx ON blog_posts (updated_at)",
      "CREATE INDEX IF NOT EXISTS blog_posts_created_at_idx ON blog_posts (created_at)",
    ]) await tx.execute(index);

    for (const name of ["collection_page", "occasions_page"]) {
      await tx.execute(`CREATE TABLE IF NOT EXISTS ${name} (
        id integer PRIMARY KEY NOT NULL,
        meta_meta_title text,
        meta_meta_description text,
        meta_excerpt text,
        meta_meta_keywords text,
        meta_canonical_url text,
        meta_featured_image_id integer REFERENCES media(id) ON DELETE SET NULL,
        meta_no_index integer DEFAULT false,
        meta_no_follow integer DEFAULT false,
        meta_social_title text,
        meta_social_description text,
        updated_at text,
        created_at text
      )`);
      await tx.execute(`CREATE INDEX IF NOT EXISTS ${name}_meta_meta_featured_image_idx ON ${name} (meta_featured_image_id)`);
    }

    const lockedColumns = await columns("payload_locked_documents_rels");
    if (!lockedColumns.has("blog_posts_id")) {
      await tx.execute("ALTER TABLE payload_locked_documents_rels ADD COLUMN blog_posts_id integer REFERENCES blog_posts(id) ON DELETE CASCADE");
    }
    await tx.execute("CREATE INDEX IF NOT EXISTS payload_locked_documents_rels_blog_posts_id_idx ON payload_locked_documents_rels (blog_posts_id)");
    await tx.commit();
  } catch (error) {
    await tx.rollback();
    throw error;
  }
}
