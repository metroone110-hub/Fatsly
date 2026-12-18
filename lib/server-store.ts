import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { INITIAL_PRODUCTS } from './catalog-data';
import { d1Query, ensureD1Schema, isD1Configured } from './d1';
import { isCloudSqlConfigured } from '../src/db/index.ts';
import {
  getCloudSqlSetting,
  readCloudSqlStore,
  setCloudSqlSetting,
  writeCloudSqlStore,
} from '../src/db/store.ts';
import {
  Order,
  Product,
  PromoCode,
  RestockAlert,
  UserAddress,
  UserProfile,
} from './types';

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

export interface DatabaseState {
  products: Product[];
  orders: Order[];
  restockAlerts: RestockAlert[];
  promoCodes: PromoCode[];
  newsletterEmails: string[];
  announcement: {
    textFr: string;
    textEn: string;
    active: boolean;
  };
  users: StoredUser[];
  adminPasscodeHash?: string;
}

const DB_PATH = path.join('/tmp', 'fatsly-store-v1.json');

const globalForSecret = globalThis as unknown as {
  __fatslySessionSecret?: string;
};

const SECRET_FILE_PATH = path.join('/tmp', 'fatsly-session-secret.key');

export async function getSessionSecret(): Promise<string> {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  if (globalForSecret.__fatslySessionSecret) {
    return globalForSecret.__fatslySessionSecret;
  }

  if (isCloudSqlConfigured()) {
    try {
      const existing = await getCloudSqlSetting<string>('session_secret');
      if (typeof existing === 'string' && existing.length >= 32) {
        globalForSecret.__fatslySessionSecret = existing;
        return existing;
      }
      const generated = crypto.randomBytes(32).toString('hex');
      await setCloudSqlSetting('session_secret', generated);
      globalForSecret.__fatslySessionSecret = generated;
      return generated;
    } catch {
      // Fallback to D1 / local secret file
    }
  }

  if (isD1Configured()) {
    try {
      await ensureD1Schema();
      const rows = await d1Query<{ value_json: string }>(
        'SELECT value_json FROM site_settings WHERE key = ?',
        ['session_secret']
      );
      if (rows[0]?.value_json) {
        const parsed = JSON.parse(rows[0].value_json);
        if (typeof parsed === 'string' && parsed.length >= 32) {
          globalForSecret.__fatslySessionSecret = parsed;
          return parsed;
        }
      }
      const generated = crypto.randomBytes(32).toString('hex');
      await d1Query(
        'INSERT OR REPLACE INTO site_settings (key, value_json) VALUES (?, ?)',
        ['session_secret', JSON.stringify(generated)]
      );
      globalForSecret.__fatslySessionSecret = generated;
      return generated;
    } catch {
      // Fallback to local secret file / memory
    }
  }

  try {
    if (fs.existsSync(SECRET_FILE_PATH)) {
      const saved = fs.readFileSync(SECRET_FILE_PATH, 'utf8').trim();
      if (saved.length >= 32) {
        globalForSecret.__fatslySessionSecret = saved;
        return saved;
      }
    }
  } catch {
    // Ignore read errors
  }

  const generated = crypto.randomBytes(32).toString('hex');
  try {
    fs.writeFileSync(SECRET_FILE_PATH, generated, 'utf8');
  } catch {
    // Ignore write errors in read-only edge envs
  }
  globalForSecret.__fatslySessionSecret = generated;
  return generated;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const keyBuf = Buffer.from(key, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export async function signToken(payload: Record<string, unknown>): Promise<string> {
  const secret = await getSessionSecret();
  const data = Buffer.from(
    JSON.stringify({ ...payload, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

export async function verifyToken(token: string): Promise<Record<string, unknown> | null> {
  if (!token || !token.includes('.')) return null;
  const secret = await getSessionSecret();
  const [data, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(data)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (typeof parsed.exp === 'number' && parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function createInitialDb(): DatabaseState {
  return {
    products: INITIAL_PRODUCTS,
    orders: [
      {
        id: 'FAT-1042',
        trackingCode: 'FAT-CI-1042',
        customerEmail: 'yao.kouame@example.ci',
        customerName: 'Yao Kouamé',
        customerPhone: '+225 07 00 00 12 34',
        shippingAddress: {
          fullName: 'Yao Kouamé',
          email: 'yao.kouame@example.ci',
          phone: '+225 07 00 00 12 34',
          city: 'Abidjan',
          commune: 'Cocody Riviera 3',
          street: 'Rue des Jardins, Villa 14',
          country: 'Côte d’Ivoire',
        },
        items: [
          {
            productId: 'fatsly-cap-00',
            slug: 'casquette-fatsly-globe-00',
            nameFr: 'Casquette FATSLY Globe Edition',
            nameEn: 'FATSLY Globe Edition Cap',
            priceFcfa: 15000,
            size: 'Unique',
            color: 'Noir / Blanc',
            quantity: 1,
            category: 'casquettes',
            signNumber: '00',
            accentColor: '#E10600',
          },
        ],
        subtotalFcfa: 15000,
        discountFcfa: 0,
        shippingFcfa: 2000,
        totalFcfa: 17000,
        paymentMethod: 'mobile_money',
        paymentProvider: 'Wave',
        paymentStatus: 'paid',
        status: 'expediee',
        createdAt: '2026-12-10T14:20:00.000Z',
      },
    ],
    restockAlerts: [],
    promoCodes: [
      { code: 'FATSLY10', discountPercent: 10, active: true, usesCount: 3 },
      { code: 'ZODIAC15', discountPercent: 15, active: true, usesCount: 1 },
    ],
    newsletterEmails: [],
    announcement: {
      textFr: 'Livraison partout en Côte d’Ivoire',
      textEn: 'Delivery across Côte d’Ivoire & Worldwide',
      active: true,
    },
    users: [],
  };
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const CATALOG_VERSION = 'v5-debardeurs';

function mergeCatalogSeed(existingProducts: Product[]): Product[] {
  const existingMap = new Map(existingProducts.map((p) => [p.id, p]));
  const seededIds = new Set(INITIAL_PRODUCTS.map((p) => p.id));

  const mergedInitial = INITIAL_PRODUCTS.map((seedProd) => {
    const prev = existingMap.get(seedProd.id);
    if (!prev) return seedProd;
    const prevReviews = Array.isArray(prev.reviews) ? prev.reviews : [];
    const seedIdsInPrev = new Set(prevReviews.map((r) => r.id));
    const mergedReviews = [
      ...prevReviews,
      ...(seedProd.reviews || []).filter((r) => !seedIdsInPrev.has(r.id)),
    ];
    return {
      ...seedProd,
      available: prev.available,
      sizeStock: prev.sizeStock,
      priceFcfa: prev.priceFcfa,
      modelUrl: seedProd.modelUrl ?? prev.modelUrl,
      reviews: mergedReviews,
    };
  });

  const customAdminProducts = existingProducts.filter(
    (p) => !seededIds.has(p.id) && p.id !== 'fatsly-sweat-belier'
  );

  return [...mergedInitial, ...customAdminProducts];
}

function readLocalStore(): DatabaseState {
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseState & { catalogVersion?: string };
      if (parsed && Array.isArray(parsed.products)) {
        if (parsed.catalogVersion !== CATALOG_VERSION) {
          parsed.products = mergeCatalogSeed(parsed.products);
          parsed.catalogVersion = CATALOG_VERSION;
          writeLocalStore(parsed);
        }
        return parsed;
      }
    }
  } catch {
    // Fallback to initial seed
  }
  const initial = { ...createInitialDb(), catalogVersion: CATALOG_VERSION };
  writeLocalStore(initial);
  return initial;
}

function writeLocalStore(state: DatabaseState & { catalogVersion?: string }): void {
  try {
    fs.writeFileSync(
      DB_PATH,
      JSON.stringify({ ...state, catalogVersion: CATALOG_VERSION }, null, 2),
      'utf8'
    );
  } catch {
    // Ignore write failure in read-only edge envs
  }
}

async function readD1Store(): Promise<DatabaseState> {
  await ensureD1Schema();

  const countRows = await d1Query<{ count: number }>(
    'SELECT COUNT(*) AS count FROM products',
    []
  );
  const productCount = Number(countRows[0]?.count ?? 0);

  if (productCount === 0) {
    const initial = createInitialDb();
    await writeD1Store(initial);
    await d1Query(
      `INSERT OR REPLACE INTO site_settings (key, value_json) VALUES (?, ?)`,
      ['catalog_version', JSON.stringify(CATALOG_VERSION)]
    );
    return initial;
  }

  const [
    productRows,
    orderRows,
    alertRows,
    promoRows,
    newsletterRows,
    settingRows,
    userRows,
    reviewRows,
  ] = await Promise.all([
    d1Query<Record<string, unknown>>('SELECT * FROM products ORDER BY sort_order ASC', []),
    d1Query<Record<string, unknown>>('SELECT * FROM orders ORDER BY created_at DESC', []),
    d1Query<Record<string, unknown>>('SELECT * FROM restock_alerts ORDER BY created_at DESC', []),
    d1Query<Record<string, unknown>>('SELECT * FROM promo_codes', []),
    d1Query<Record<string, unknown>>(
      'SELECT email FROM newsletter_subscribers ORDER BY created_at DESC',
      []
    ),
    d1Query<Record<string, unknown>>('SELECT key, value_json FROM site_settings', []),
    d1Query<Record<string, unknown>>('SELECT * FROM users ORDER BY created_at DESC', []),
    d1Query<Record<string, unknown>>(
      'SELECT * FROM product_reviews ORDER BY created_at DESC',
      []
    ).catch(() => [] as Record<string, unknown>[]),
  ]);

  const reviewsByProduct = new Map<string, Product['reviews']>();
  for (const rev of reviewRows) {
    const pid = String(rev.product_id || '');
    if (!pid) continue;
    const list = reviewsByProduct.get(pid) || [];
    list.push({
      id: String(rev.id),
      productId: pid,
      author: String(rev.author),
      rating: Math.max(1, Math.min(5, Number(rev.rating) || 5)),
      comment: String(rev.comment),
      photoUrl: rev.photo_url ? String(rev.photo_url) : undefined,
      orderTrackingCode: rev.order_tracking_code ? String(rev.order_tracking_code) : undefined,
      verified: Boolean(rev.verified),
      date: String(rev.created_at),
    });
    reviewsByProduct.set(pid, list);
  }

  const products: Product[] = productRows.map((r) => {
    const pid = String(r.id);
    const jsonReviews = safeJsonParse<Product['reviews']>(r.reviews_json, []);
    const tableReviews = reviewsByProduct.get(pid) || [];
    const seen = new Set(tableReviews.map((tr) => tr.id));
    const mergedReviews = [
      ...tableReviews,
      ...jsonReviews.filter((jr) => !seen.has(jr.id)),
    ];
    return {
      id: pid,
      slug: String(r.slug),
      nameFr: String(r.name_fr),
      nameEn: String(r.name_en),
      category: String(r.category) as Product['category'],
      gender: String(r.gender) as Product['gender'],
      signSlug: r.sign_slug ? String(r.sign_slug) : undefined,
      signNumber: r.sign_number ? String(r.sign_number) : undefined,
      priceFcfa: Number(r.price_fcfa),
      descriptionFr: String(r.description_fr),
      descriptionEn: String(r.description_en),
      fabricCareFr: String(r.fabric_care_fr),
      fabricCareEn: String(r.fabric_care_en),
      colors: safeJsonParse(r.colors_json, []),
      images: safeJsonParse(r.images_json, []),
      modelUrl: r.model_url ? String(r.model_url) : undefined,
      visualType: (String(r.visual_type) === 'photo' ? 'photo' : 'studio-svg') as Product['visualType'],
      available: Boolean(r.available),
      sizeStock: safeJsonParse(r.size_stock_json, {}),
      featured: Boolean(r.featured),
      isNew: Boolean(r.is_new),
      isTestItem: Boolean(r.is_test_item),
      accentColor: (r.accent_color ? String(r.accent_color) : '#0A0A0A') as Product['accentColor'],
      reviews: mergedReviews,
    };
  });

  const orders: Order[] = orderRows.map((r) => ({
    id: String(r.id),
    trackingCode: String(r.tracking_code),
    userId: r.user_id ? String(r.user_id) : undefined,
    customerEmail: String(r.customer_email),
    customerName: String(r.customer_name),
    customerPhone: String(r.customer_phone),
    shippingAddress: safeJsonParse(r.shipping_address_json, {
      fullName: '',
      email: '',
      phone: '',
      city: '',
      commune: '',
      street: '',
      country: 'Côte d’Ivoire',
    }),
    items: safeJsonParse(r.items_json, []),
    subtotalFcfa: Number(r.subtotal_fcfa),
    discountFcfa: Number(r.discount_fcfa),
    shippingFcfa: Number(r.shipping_fcfa),
    totalFcfa: Number(r.total_fcfa),
    promoCode: r.promo_code ? String(r.promo_code) : undefined,
    paymentMethod: String(r.payment_method) as Order['paymentMethod'],
    paymentProvider: r.payment_provider ? String(r.payment_provider) : undefined,
    paymentStatus: String(r.payment_status) as Order['paymentStatus'],
    status: String(r.status) as Order['status'],
    createdAt: String(r.created_at),
  }));

  const restockAlerts: RestockAlert[] = alertRows.map((r) => ({
    id: String(r.id),
    productId: String(r.product_id),
    productName: String(r.product_name),
    size: String(r.size),
    email: String(r.email),
    createdAt: String(r.created_at),
    notified: Boolean(r.notified),
  }));

  const promoCodes: PromoCode[] = promoRows.map((r) => ({
    code: String(r.code),
    discountPercent: Number(r.discount_percent),
    active: Boolean(r.active),
    usesCount: Number(r.uses_count),
  }));

  const newsletterEmails: string[] = newsletterRows.map((r) => String(r.email));

  let announcement = createInitialDb().announcement;
  let adminPasscodeHash: string | undefined;
  let catalogVersion = '';

  for (const s of settingRows) {
    if (s.key === 'announcement') {
      announcement = safeJsonParse(s.value_json, announcement);
    } else if (s.key === 'admin_passcode_hash') {
      const parsed = safeJsonParse<string | null>(s.value_json, null);
      if (parsed) adminPasscodeHash = parsed;
    } else if (s.key === 'catalog_version') {
      const parsed = safeJsonParse<string | null>(s.value_json, null);
      if (parsed) catalogVersion = parsed;
    }
  }

  let verifiedEmails = new Set<string>();
  const verifiedRow = settingRows.find((s) => s.key === 'verified_emails');
  if (verifiedRow) {
    const parsedList = safeJsonParse<string[]>(verifiedRow.value_json, []);
    verifiedEmails = new Set(parsedList.map((e) => e.toLowerCase()));
  }

  const users: StoredUser[] = userRows.map((r) => ({
    id: String(r.id),
    email: String(r.email),
    fullName: String(r.full_name),
    phone: r.phone ? String(r.phone) : '',
    zodiacSign: r.zodiac_sign ? String(r.zodiac_sign) : undefined,
    role: (String(r.role) === 'admin' ? 'admin' : 'customer') as StoredUser['role'],
    emailVerified: verifiedEmails.has(String(r.email).toLowerCase()),
    notifyDrops: Boolean(r.notify_drops),
    notifyOrders: Boolean(r.notify_orders),
    addresses: safeJsonParse<UserAddress[]>(r.addresses_json, []),
    createdAt: String(r.created_at),
    passwordHash: String(r.password_hash),
  }));

  let finalProducts = products;
  if (catalogVersion !== CATALOG_VERSION) {
    finalProducts = mergeCatalogSeed(products);
    const nextState: DatabaseState = {
      products: finalProducts,
      orders,
      restockAlerts,
      promoCodes,
      newsletterEmails,
      announcement,
      users,
      adminPasscodeHash,
    };
    await writeD1Store(nextState);
    await d1Query(
      `INSERT OR REPLACE INTO site_settings (key, value_json) VALUES (?, ?)`,
      ['catalog_version', JSON.stringify(CATALOG_VERSION)]
    );
  }

  return {
    products: finalProducts,
    orders,
    restockAlerts,
    promoCodes,
    newsletterEmails,
    announcement,
    users,
    adminPasscodeHash,
  };
}

async function writeD1Store(state: DatabaseState): Promise<void> {
  await ensureD1Schema();

  const existingProductIds = await d1Query<{ id: string }>('SELECT id FROM products', []);
  const nextProductIds = new Set(state.products.map((p) => p.id));
  for (const row of existingProductIds) {
    if (!nextProductIds.has(row.id)) {
      await d1Query('DELETE FROM products WHERE id = ?', [row.id]);
    }
  }

  await Promise.all(
    state.products.map((p, index) =>
      d1Query(
        `INSERT OR REPLACE INTO products (
          id, slug, name_fr, name_en, category, gender, sign_slug, sign_number,
          price_fcfa, description_fr, description_en, fabric_care_fr, fabric_care_en,
          colors_json, images_json, model_url, visual_type, available, size_stock_json,
          featured, is_new, is_test_item, accent_color, reviews_json, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          p.id,
          p.slug,
          p.nameFr,
          p.nameEn,
          p.category,
          p.gender,
          p.signSlug ?? null,
          p.signNumber ?? null,
          p.priceFcfa,
          p.descriptionFr,
          p.descriptionEn,
          p.fabricCareFr,
          p.fabricCareEn,
          JSON.stringify(p.colors),
          JSON.stringify(p.images),
          p.modelUrl ?? null,
          p.visualType,
          p.available ? 1 : 0,
          JSON.stringify(p.sizeStock),
          p.featured ? 1 : 0,
          p.isNew ? 1 : 0,
          p.isTestItem ? 1 : 0,
          p.accentColor ?? '#0A0A0A',
          JSON.stringify(p.reviews || []),
          index,
        ]
      )
    )
  );

  const allReviews = state.products.flatMap((p) =>
    (p.reviews || []).map((rev) => ({ productId: p.id, rev }))
  );
  await Promise.all(
    allReviews.map(({ productId, rev }) =>
      d1Query(
        `INSERT OR REPLACE INTO product_reviews (
          id, product_id, author, rating, comment, photo_url, order_tracking_code, verified, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          rev.id,
          productId,
          rev.author,
          rev.rating,
          rev.comment,
          rev.photoUrl ?? null,
          rev.orderTrackingCode ?? null,
          rev.verified ? 1 : 0,
          rev.date || new Date().toISOString(),
        ]
      )
    )
  );

  await Promise.all(
    state.orders.map((o) =>
      d1Query(
        `INSERT OR REPLACE INTO orders (
          id, tracking_code, user_id, customer_email, customer_name, customer_phone,
          shipping_address_json, items_json, subtotal_fcfa, discount_fcfa,
          shipping_fcfa, total_fcfa, promo_code, payment_method, payment_provider,
          payment_status, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          o.id,
          o.trackingCode,
          o.userId ?? null,
          o.customerEmail,
          o.customerName,
          o.customerPhone,
          JSON.stringify(o.shippingAddress),
          JSON.stringify(o.items),
          o.subtotalFcfa,
          o.discountFcfa,
          o.shippingFcfa,
          o.totalFcfa,
          o.promoCode ?? null,
          o.paymentMethod,
          o.paymentProvider ?? '',
          o.paymentStatus,
          o.status,
          o.createdAt,
        ]
      )
    )
  );

  await Promise.all(
    state.restockAlerts.map((a) =>
      d1Query(
        `INSERT OR REPLACE INTO restock_alerts (
          id, product_id, product_name, size, email, created_at, notified
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [a.id, a.productId, a.productName, a.size, a.email, a.createdAt, a.notified ? 1 : 0]
      )
    )
  );

  await Promise.all(
    state.promoCodes.map((pc) =>
      d1Query(
        `INSERT OR REPLACE INTO promo_codes (
          code, discount_percent, active, uses_count
        ) VALUES (?, ?, ?, ?)`,
        [pc.code, pc.discountPercent, pc.active ? 1 : 0, pc.usesCount]
      )
    )
  );

  await Promise.all(
    state.newsletterEmails.map((email) =>
      d1Query(
        `INSERT OR IGNORE INTO newsletter_subscribers (email, created_at) VALUES (?, ?)`,
        [email, new Date().toISOString()]
      )
    )
  );

  await d1Query(
    `INSERT OR REPLACE INTO site_settings (key, value_json) VALUES (?, ?)`,
    ['announcement', JSON.stringify(state.announcement)]
  );

  if (state.adminPasscodeHash) {
    await d1Query(
      `INSERT OR REPLACE INTO site_settings (key, value_json) VALUES (?, ?)`,
      ['admin_passcode_hash', JSON.stringify(state.adminPasscodeHash)]
    );
  }

  const verifiedList = state.users
    .filter((u) => u.emailVerified)
    .map((u) => u.email.toLowerCase());
  await d1Query(
    `INSERT OR REPLACE INTO site_settings (key, value_json) VALUES (?, ?)`,
    ['verified_emails', JSON.stringify(verifiedList)]
  );

  const existingUserIds = await d1Query<{ id: string }>('SELECT id FROM users', []);
  const nextUserIds = new Set(state.users.map((u) => u.id));
  for (const row of existingUserIds) {
    if (!nextUserIds.has(row.id)) {
      await d1Query('DELETE FROM users WHERE id = ?', [row.id]);
    }
  }

  await Promise.all(
    state.users.map((u) =>
      d1Query(
        `INSERT OR REPLACE INTO users (
          id, email, full_name, phone, zodiac_sign, role, notify_drops,
          notify_orders, addresses_json, password_hash, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          u.id,
          u.email,
          u.fullName,
          u.phone || '',
          u.zodiacSign ?? null,
          u.role,
          u.notifyDrops ? 1 : 0,
          u.notifyOrders ? 1 : 0,
          JSON.stringify(u.addresses || []),
          u.passwordHash,
          u.createdAt,
        ]
      )
    )
  );
}

export async function readStore(): Promise<DatabaseState> {
  if (isCloudSqlConfigured()) {
    try {
      return await readCloudSqlStore(createInitialDb);
    } catch (err) {
      console.warn(
        'Cloud SQL unavailable, using fallback store:',
        err instanceof Error ? err.message : 'Unknown error'
      );
    }
  }
  if (isD1Configured()) {
    try {
      return await readD1Store();
    } catch (err) {
      console.warn(
        'Cloudflare D1 unavailable, using local fallback:',
        err instanceof Error ? err.message : 'Unknown error'
      );
    }
  }
  return readLocalStore();
}

export async function writeStore(state: DatabaseState): Promise<void> {
  writeLocalStore(state);
  if (isCloudSqlConfigured()) {
    try {
      await writeCloudSqlStore(state);
      return;
    } catch (err) {
      console.warn(
        'Cloud SQL write failed, local store updated:',
        err instanceof Error ? err.message : 'Unknown error'
      );
    }
  }
  if (isD1Configured()) {
    try {
      await writeD1Store(state);
    } catch (err) {
      console.warn(
        'Cloudflare D1 write failed, local store updated:',
        err instanceof Error ? err.message : 'Unknown error'
      );
    }
  }
}

export function sanitizeUser(user: StoredUser): UserProfile {
  const { passwordHash: _ignored, ...safe } = user;
  void _ignored;
  return safe;
}
