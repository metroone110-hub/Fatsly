import {
  boolean,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const products = pgTable('products', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  nameFr: text('name_fr').notNull(),
  nameEn: text('name_en').notNull(),
  category: text('category').notNull(),
  gender: text('gender').notNull(),
  signSlug: text('sign_slug'),
  signNumber: text('sign_number'),
  priceFcfa: integer('price_fcfa').notNull(),
  descriptionFr: text('description_fr').notNull(),
  descriptionEn: text('description_en').notNull(),
  fabricCareFr: text('fabric_care_fr').notNull(),
  fabricCareEn: text('fabric_care_en').notNull(),
  colorsJson: text('colors_json').notNull(),
  imagesJson: text('images_json').notNull(),
  modelUrl: text('model_url'),
  visualType: text('visual_type').notNull(),
  available: boolean('available').notNull().default(false),
  sizeStockJson: text('size_stock_json').notNull(),
  featured: boolean('featured').notNull().default(false),
  isNew: boolean('is_new').notNull().default(false),
  isTestItem: boolean('is_test_item').notNull().default(false),
  accentColor: text('accent_color').notNull(),
  reviewsJson: text('reviews_json').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  uid: text('uid').unique(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  phone: text('phone').notNull().default(''),
  zodiacSign: text('zodiac_sign'),
  role: text('role').notNull().default('customer'),
  notifyDrops: boolean('notify_drops').notNull().default(true),
  notifyOrders: boolean('notify_orders').notNull().default(true),
  addressesJson: text('addresses_json').notNull().default('[]'),
  passwordHash: text('password_hash').notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const orders = pgTable(
  'orders',
  {
    id: text('id').primaryKey(),
    trackingCode: text('tracking_code').notNull().unique(),
    userId: text('user_id'),
    customerEmail: text('customer_email').notNull(),
    customerName: text('customer_name').notNull(),
    customerPhone: text('customer_phone').notNull(),
    shippingAddressJson: text('shipping_address_json').notNull(),
    itemsJson: text('items_json').notNull(),
    subtotalFcfa: integer('subtotal_fcfa').notNull(),
    discountFcfa: integer('discount_fcfa').notNull(),
    shippingFcfa: integer('shipping_fcfa').notNull(),
    totalFcfa: integer('total_fcfa').notNull(),
    promoCode: text('promo_code'),
    paymentMethod: text('payment_method').notNull(),
    paymentProvider: text('payment_provider').notNull(),
    paymentStatus: text('payment_status').notNull(),
    status: text('status').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    index('idx_orders_tracking').on(table.trackingCode),
    index('idx_orders_user_id').on(table.userId),
    index('idx_orders_email').on(table.customerEmail),
  ]
);

export const restockAlerts = pgTable('restock_alerts', {
  id: text('id').primaryKey(),
  productId: text('product_id').notNull(),
  productName: text('product_name').notNull(),
  size: text('size').notNull(),
  email: text('email').notNull(),
  createdAt: text('created_at').notNull(),
  notified: boolean('notified').notNull().default(false),
});

export const promoCodes = pgTable('promo_codes', {
  code: text('code').primaryKey(),
  discountPercent: integer('discount_percent').notNull(),
  active: boolean('active').notNull().default(true),
  usesCount: integer('uses_count').notNull().default(0),
});

export const newsletterSubscribers = pgTable('newsletter_subscribers', {
  email: text('email').primaryKey(),
  createdAt: text('created_at').notNull(),
});

export const siteSettings = pgTable('site_settings', {
  key: text('key').primaryKey(),
  valueJson: text('value_json').notNull(),
});

export const productReviews = pgTable(
  'product_reviews',
  {
    id: text('id').primaryKey(),
    productId: text('product_id').notNull(),
    author: text('author').notNull(),
    rating: integer('rating').notNull(),
    comment: text('comment').notNull(),
    photoUrl: text('photo_url'),
    orderTrackingCode: text('order_tracking_code'),
    verified: boolean('verified').notNull().default(true),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_reviews_product').on(table.productId)]
);

export const userAccountData = pgTable('user_account_data', {
  userId: text('user_id').primaryKey(),
  favoritesJson: text('favorites_json').notNull().default('[]'),
  cartJson: text('cart_json').notNull().default('[]'),
  updatedAt: text('updated_at').notNull(),
});

export const syncLogs = pgTable('sync_logs', {
  id: serial('id').primaryKey(),
  entity: text('entity').notNull(),
  entityId: text('entity_id').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});
