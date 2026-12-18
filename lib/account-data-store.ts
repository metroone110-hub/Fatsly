import fs from 'node:fs';
import path from 'node:path';
import { d1Query, isD1Configured } from './d1';
import { isCloudSqlConfigured } from '../src/db/index.ts';
import {
  deleteCloudSqlAccountData,
  getCloudSqlAccountData,
  saveCloudSqlAccountData,
} from '../src/db/store.ts';
import type { CartItem, ProductCategory } from './types';

export interface AccountDataRecord {
  favorites: string[];
  cart: CartItem[];
  updatedAt: string;
}

const DATA_FILE_PATH = path.join('/tmp', 'fatsly-account-data-v1.json');

const ALLOWED_CATEGORIES: ReadonlySet<ProductCategory> = new Set([
  't-shirts',
  'debardeurs',
  'manches-longues',
  'sweats',
  'pantalons',
  'casquettes',
  'accessoires',
]);

const globalForAccountData = globalThis as unknown as {
  __fatslyAccountData?: Record<string, AccountDataRecord>;
  __fatslyAccountDataSchemaReady?: Promise<void> | null;
};

function sanitizeProductId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.trim().slice(0, 120);
  if (!clean || !/^[a-zA-Z0-9_-]+$/.test(clean)) return null;
  return clean;
}

export function sanitizeFavorites(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<string>();
  for (const item of raw) {
    const id = sanitizeProductId(item);
    if (id) unique.add(id);
    if (unique.size >= 200) break;
  }
  return Array.from(unique);
}

export function sanitizeCartItems(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const result: CartItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const productId = sanitizeProductId(rec.productId);
    const slug = typeof rec.slug === 'string' ? rec.slug.trim().slice(0, 160) : '';
    const nameFr = typeof rec.nameFr === 'string' ? rec.nameFr.trim().slice(0, 160) : '';
    const nameEn = typeof rec.nameEn === 'string' ? rec.nameEn.trim().slice(0, 160) : '';
    const priceFcfa = Number(rec.priceFcfa);
    const size = typeof rec.size === 'string' ? rec.size.trim().slice(0, 40) : '';
    const color = typeof rec.color === 'string' ? rec.color.trim().slice(0, 60) : '';
    const quantity = Math.floor(Number(rec.quantity));
    const categoryRaw = typeof rec.category === 'string' ? rec.category : '';

    if (
      !productId ||
      !slug ||
      !nameFr ||
      !Number.isFinite(priceFcfa) ||
      priceFcfa < 0 ||
      priceFcfa > 10_000_000 ||
      !size ||
      !color ||
      !Number.isFinite(quantity) ||
      quantity < 1 ||
      !ALLOWED_CATEGORIES.has(categoryRaw as ProductCategory)
    ) {
      continue;
    }

    const item: CartItem = {
      productId,
      slug,
      nameFr,
      nameEn: nameEn || nameFr,
      priceFcfa: Math.round(priceFcfa),
      size,
      color,
      quantity: Math.min(20, quantity),
      category: categoryRaw as ProductCategory,
    };
    if (typeof rec.image === 'string' && rec.image.trim()) {
      item.image = rec.image.trim().slice(0, 500);
    }
    if (typeof rec.signNumber === 'string' && rec.signNumber.trim()) {
      item.signNumber = rec.signNumber.trim().slice(0, 12);
    }
    if (typeof rec.accentColor === 'string' && rec.accentColor.trim()) {
      item.accentColor = rec.accentColor.trim().slice(0, 32);
    }

    result.push(item);
    if (result.length >= 50) break;
  }
  return result;
}

async function ensureAccountDataSchema(): Promise<void> {
  if (!globalForAccountData.__fatslyAccountDataSchemaReady) {
    globalForAccountData.__fatslyAccountDataSchemaReady = d1Query(
      `CREATE TABLE IF NOT EXISTS user_account_data (
        user_id TEXT PRIMARY KEY,
        favorites_json TEXT NOT NULL DEFAULT '[]',
        cart_json TEXT NOT NULL DEFAULT '[]',
        updated_at TEXT NOT NULL
      )`,
      []
    )
      .then(() => undefined)
      .catch((err) => {
        globalForAccountData.__fatslyAccountDataSchemaReady = null;
        throw err;
      });
  }
  return globalForAccountData.__fatslyAccountDataSchemaReady;
}

function readLocalMap(): Record<string, AccountDataRecord> {
  if (globalForAccountData.__fatslyAccountData) {
    return globalForAccountData.__fatslyAccountData;
  }
  try {
    if (fs.existsSync(DATA_FILE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE_PATH, 'utf8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        globalForAccountData.__fatslyAccountData = parsed as Record<string, AccountDataRecord>;
        return globalForAccountData.__fatslyAccountData;
      }
    }
  } catch {
    // Ignore read errors in edge/read-only runtimes
  }
  globalForAccountData.__fatslyAccountData = {};
  return globalForAccountData.__fatslyAccountData;
}

function writeLocalMap(map: Record<string, AccountDataRecord>): void {
  globalForAccountData.__fatslyAccountData = map;
  try {
    fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(map), 'utf8');
  } catch {
    // Ignore write errors in edge/read-only runtimes
  }
}

export async function getAccountData(userId: string): Promise<AccountDataRecord> {
  const empty: AccountDataRecord = {
    favorites: [],
    cart: [],
    updatedAt: new Date(0).toISOString(),
  };
  if (!userId) return empty;

  if (isCloudSqlConfigured()) {
    try {
      const row = await getCloudSqlAccountData(userId);
      if (row) {
        let favs: unknown = [];
        let cart: unknown = [];
        try {
          favs = JSON.parse(row.favoritesJson);
        } catch {
          favs = [];
        }
        try {
          cart = JSON.parse(row.cartJson);
        } catch {
          cart = [];
        }
        return {
          favorites: sanitizeFavorites(favs),
          cart: sanitizeCartItems(cart),
          updatedAt: row.updatedAt || new Date().toISOString(),
        };
      }
      return empty;
    } catch {
      // Fallback to D1 / local store
    }
  }

  if (isD1Configured()) {
    try {
      await ensureAccountDataSchema();
      const rows = await d1Query<{
        favorites_json: string;
        cart_json: string;
        updated_at: string;
      }>(
        'SELECT favorites_json, cart_json, updated_at FROM user_account_data WHERE user_id = ?',
        [userId]
      );
      if (rows[0]) {
        let favs: unknown = [];
        let cart: unknown = [];
        try {
          favs = JSON.parse(rows[0].favorites_json);
        } catch {
          favs = [];
        }
        try {
          cart = JSON.parse(rows[0].cart_json);
        } catch {
          cart = [];
        }
        return {
          favorites: sanitizeFavorites(favs),
          cart: sanitizeCartItems(cart),
          updatedAt: rows[0].updated_at || new Date().toISOString(),
        };
      }
      return empty;
    } catch {
      // Fallback to local store
    }
  }

  const map = readLocalMap();
  const record = map[userId];
  if (!record) return empty;
  return {
    favorites: sanitizeFavorites(record.favorites),
    cart: sanitizeCartItems(record.cart),
    updatedAt: record.updatedAt || empty.updatedAt,
  };
}

export async function saveAccountData(
  userId: string,
  next: { favorites: string[]; cart: CartItem[] }
): Promise<AccountDataRecord> {
  const record: AccountDataRecord = {
    favorites: sanitizeFavorites(next.favorites),
    cart: sanitizeCartItems(next.cart),
    updatedAt: new Date().toISOString(),
  };

  if (isCloudSqlConfigured()) {
    try {
      await saveCloudSqlAccountData(
        userId,
        JSON.stringify(record.favorites),
        JSON.stringify(record.cart),
        record.updatedAt
      );
      return record;
    } catch {
      // Fallback to D1 / local store
    }
  }

  if (isD1Configured()) {
    try {
      await ensureAccountDataSchema();
      await d1Query(
        `INSERT OR REPLACE INTO user_account_data (user_id, favorites_json, cart_json, updated_at)
         VALUES (?, ?, ?, ?)`,
        [
          userId,
          JSON.stringify(record.favorites),
          JSON.stringify(record.cart),
          record.updatedAt,
        ]
      );
      return record;
    } catch {
      // Fallback to local store
    }
  }

  const map = readLocalMap();
  map[userId] = record;
  writeLocalMap(map);
  return record;
}

export async function toggleAccountFavorite(
  userId: string,
  productId: string
): Promise<AccountDataRecord | null> {
  const cleanId = sanitizeProductId(productId);
  if (!cleanId) return null;

  const current = await getAccountData(userId);
  const exists = current.favorites.includes(cleanId);
  const favorites = exists
    ? current.favorites.filter((id) => id !== cleanId)
    : [...current.favorites, cleanId];

  return saveAccountData(userId, { favorites, cart: current.cart });
}

export async function deleteAccountData(userId: string): Promise<void> {
  if (!userId) return;

  if (isCloudSqlConfigured()) {
    try {
      await deleteCloudSqlAccountData(userId);
    } catch {
      // Fallback cleanup below
    }
  }

  if (isD1Configured()) {
    try {
      await ensureAccountDataSchema();
      await d1Query('DELETE FROM user_account_data WHERE user_id = ?', [userId]);
    } catch {
      // Fallback cleanup below
    }
  }

  const map = readLocalMap();
  if (Object.prototype.hasOwnProperty.call(map, userId)) {
    delete map[userId];
    writeLocalMap(map);
  }
}
