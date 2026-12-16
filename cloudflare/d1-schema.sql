-- FATSLY Official E-Commerce Schema for Cloudflare D1 (SQLite)

CREATE TABLE IF NOT EXISTS products (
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
);

CREATE TABLE IF NOT EXISTS orders (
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
);

CREATE INDEX IF NOT EXISTS idx_orders_tracking ON orders(tracking_code);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(customer_email);

CREATE TABLE IF NOT EXISTS restock_alerts (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  size TEXT NOT NULL,
  email TEXT NOT NULL,
  created_at TEXT NOT NULL,
  notified INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS promo_codes (
  code TEXT PRIMARY KEY,
  discount_percent INTEGER NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  uses_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  email TEXT PRIMARY KEY,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS site_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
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
);

CREATE TABLE IF NOT EXISTS product_reviews (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  author TEXT NOT NULL,
  rating INTEGER NOT NULL,
  comment TEXT NOT NULL,
  photo_url TEXT,
  order_tracking_code TEXT,
  verified INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reviews_product ON product_reviews(product_id);
