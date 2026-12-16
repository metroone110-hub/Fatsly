interface D1QueryMeta {
  changed_db?: boolean;
  changes?: number;
  duration?: number;
}

interface D1Result<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta?: D1QueryMeta;
}

interface D1ApiResponse<T = Record<string, unknown>> {
  success: boolean;
  errors?: Array<{ code: number; message: string }>;
  result?: D1Result<T>[];
}

const SAFE_CF_ID_REGEX = /^[a-f0-9-]{8,64}$/i;

function getD1Config() {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() || '';
  const databaseId = process.env.CLOUDFLARE_D1_DATABASE_ID?.trim() || '';
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim() || '';

  if (!accountId || !databaseId || !apiToken) {
    return null;
  }
  if (!SAFE_CF_ID_REGEX.test(accountId) || !SAFE_CF_ID_REGEX.test(databaseId)) {
    return null;
  }

  return { accountId, databaseId, apiToken };
}

export function isD1Configured(): boolean {
  return getD1Config() !== null;
}

export async function d1Query<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  const cfg = getD1Config();
  if (!cfg) {
    throw new Error('Cloudflare D1 is not configured.');
  }

  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${cfg.accountId}/d1/database/${cfg.databaseId}/query`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sql,
      params,
    }),
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Cloudflare D1 HTTP error (${response.status})`);
  }

  const payload = (await response.json()) as D1ApiResponse<T>;
  if (!payload.success || !Array.isArray(payload.result) || payload.result.length === 0) {
    const code = payload.errors?.[0]?.code ?? 'unknown';
    throw new Error(`Cloudflare D1 query failed (code: ${code})`);
  }

  return payload.result[0].results || [];
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    name_fr TEXT NOT NULL,
    name_en TEXT NOT NULL,
    category TEXT NOT NULL,
    gender TEXT NOT NULL,
    sign_slug TEXT,
    sign_number TEXT,
    price_fcfa INTEGER NOT NULL,
    description_fr TEXT NOT NULL,
    description_en TEXT NOT NULL,
    fabric_care_fr TEXT NOT NULL,
    fabric_care_en TEXT NOT NULL,
    colors_json TEXT NOT NULL,
    images_json TEXT NOT NULL,
    model_url TEXT,
    visual_type TEXT NOT NULL,
    available INTEGER NOT NULL DEFAULT 0,
    size_stock_json TEXT NOT NULL,
    featured INTEGER NOT NULL DEFAULT 0,
    is_new INTEGER NOT NULL DEFAULT 0,
    is_test_item INTEGER NOT NULL DEFAULT 0,
    accent_color TEXT NOT NULL,
    reviews_json TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    tracking_code TEXT UNIQUE NOT NULL,
    user_id TEXT,
    customer_email TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    shipping_address_json TEXT NOT NULL,
    items_json TEXT NOT NULL,
    subtotal_fcfa INTEGER NOT NULL,
    discount_fcfa INTEGER NOT NULL,
    shipping_fcfa INTEGER NOT NULL,
    total_fcfa INTEGER NOT NULL,
    promo_code TEXT,
    payment_method TEXT NOT NULL,
    payment_provider TEXT NOT NULL,
    payment_status TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_orders_tracking ON orders(tracking_code)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(customer_email)`,
  `CREATE TABLE IF NOT EXISTS restock_alerts (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    product_name TEXT NOT NULL,
    size TEXT NOT NULL,
    email TEXT NOT NULL,
    created_at TEXT NOT NULL,
    notified INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS promo_codes (
    code TEXT PRIMARY KEY,
    discount_percent INTEGER NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    uses_count INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    email TEXT PRIMARY KEY,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    zodiac_sign TEXT,
    role TEXT NOT NULL DEFAULT 'customer',
    notify_drops INTEGER NOT NULL DEFAULT 1,
    notify_orders INTEGER NOT NULL DEFAULT 1,
    addresses_json TEXT NOT NULL DEFAULT '[]',
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS product_reviews (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    author TEXT NOT NULL,
    rating INTEGER NOT NULL,
    comment TEXT NOT NULL,
    photo_url TEXT,
    order_tracking_code TEXT,
    verified INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_reviews_product ON product_reviews(product_id)`,
];

let schemaReadyPromise: Promise<void> | null = null;

export async function ensureD1Schema(): Promise<void> {
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      for (const stmt of SCHEMA_STATEMENTS) {
        await d1Query(stmt, []);
      }
      try {
        await d1Query('ALTER TABLE products ADD COLUMN model_url TEXT', []);
      } catch {
        // Column already exists on migrated databases
      }
    })().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  return schemaReadyPromise;
}
