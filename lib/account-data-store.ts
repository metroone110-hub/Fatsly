import fs from 'node:fs';
import path from 'node:path';
import { d1Query, ensureD1Schema, isD1Configured } from './d1';
import { CartItem } from './types';

export interface AccountDataRecord {
  favorites: string[];
  cart: CartItem[];
  updatedAt: string;
}

const LOCAL_FILE = path.join('/tmp', 'fatsly-account-data-v1.json');
const SAFE_USER_KEY_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

function safeKey(userId: string): string {
  const cleaned = userId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return SAFE_USER_KEY_REGEX.test(cleaned) ? `acct_${cleaned}` : '';
}

function readLocalMap(): Record<string, AccountDataRecord> {
  try {
    if (fs.existsSync(LOCAL_FILE)) {
      const raw = fs.readFileSync(LOCAL_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed as Record<string, AccountDataRecord>;
      }
    }
  } catch {
    // Ignore read errors
  }
  return {};
}

function writeLocalMap(map: Record<string, AccountDataRecord>): void {
  try {
    fs.writeFileSync(LOCAL_FILE, JSON.stringify(map), 'utf8');
  } catch {
    // Ignore write errors on read-only runtimes
  }
}

export async function readAccountData(userId: string): Promise<AccountDataRecord> {
  const key = safeKey(userId);
  const empty: AccountDataRecord = {
    favorites: [],
    cart: [],
    updatedAt: new Date().toISOString(),
  };
  if (!key) return empty;

  if (isD1Configured()) {
    try {
      await ensureD1Schema();
      const rows = await d1Query<{ value_json: string }>(
        'SELECT value_json FROM site_settings WHERE key = ?',
        [key]
      );
      if (rows[0]?.value_json) {
        const parsed = JSON.parse(rows[0].value_json) as Partial<AccountDataRecord>;
        return {
          favorites: Array.isArray(parsed.favorites)
            ? parsed.favorites.filter((id): id is string => typeof id === 'string').slice(0, 100)
            : [],
          cart: Array.isArray(parsed.cart) ? parsed.cart.slice(0, 50) : [],
          updatedAt:
            typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
        };
      }
      return empty;
    } catch {
      // Fallback to local map
    }
  }

  const map = readLocalMap();
  return map[key] || empty;
}

export async function writeAccountData(
  userId: string,
  data: AccountDataRecord
): Promise<void> {
  const key = safeKey(userId);
  if (!key) return;

  const clean: AccountDataRecord = {
    favorites: Array.from(
      new Set(data.favorites.filter((id): id is string => typeof id === 'string'))
    ).slice(0, 100),
    cart: Array.isArray(data.cart) ? data.cart.slice(0, 50) : [],
    updatedAt: new Date().toISOString(),
  };

  const map = readLocalMap();
  map[key] = clean;
  writeLocalMap(map);

  if (isD1Configured()) {
    try {
      await ensureD1Schema();
      await d1Query(
        'INSERT OR REPLACE INTO site_settings (key, value_json) VALUES (?, ?)',
        [key, JSON.stringify(clean)]
      );
    } catch {
      // Local fallback already updated
    }
  }
}

export async function deleteAccountData(userId: string): Promise<void> {
  const key = safeKey(userId);
  if (!key) return;

  const map = readLocalMap();
  delete map[key];
  writeLocalMap(map);

  if (isD1Configured()) {
    try {
      await ensureD1Schema();
      await d1Query('DELETE FROM site_settings WHERE key = ?', [key]);
    } catch {
      // Ignore cleanup errors
    }
  }
}
