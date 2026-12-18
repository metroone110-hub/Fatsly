import { NextRequest, NextResponse } from 'next/server';
import { readAccountData, writeAccountData } from '@/lib/account-data-store';
import { getAuthenticatedUserId } from '@/lib/api-auth';
import { readStore } from '@/lib/server-store';
import { CartItem, ProductCategory } from '@/lib/types';

export const dynamic = 'force-dynamic';

const VALID_CATEGORIES = new Set<ProductCategory>([
  't-shirts',
  'debardeurs',
  'manches-longues',
  'sweats',
  'pantalons',
  'casquettes',
  'accessoires',
]);

const SAFE_PRODUCT_ID = /^[a-zA-Z0-9_-]{1,128}$/;

function sanitizeCartItems(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const clean: CartItem[] = [];
  for (const entry of raw.slice(0, 50)) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const productId = typeof item.productId === 'string' ? item.productId.trim() : '';
    const slug = typeof item.slug === 'string' ? item.slug.trim().slice(0, 120) : '';
    const nameFr = typeof item.nameFr === 'string' ? item.nameFr.trim().slice(0, 140) : '';
    const nameEn = typeof item.nameEn === 'string' ? item.nameEn.trim().slice(0, 140) : nameFr;
    const categoryRaw = typeof item.category === 'string' ? item.category : 't-shirts';
    const category: ProductCategory = VALID_CATEGORIES.has(categoryRaw as ProductCategory)
      ? (categoryRaw as ProductCategory)
      : 't-shirts';
    const priceFcfa = Number(item.priceFcfa);
    const quantity = Math.max(1, Math.min(20, Math.round(Number(item.quantity) || 1)));
    const size = typeof item.size === 'string' ? item.size.trim().slice(0, 24) : 'Unique';
    const color = typeof item.color === 'string' ? item.color.trim().slice(0, 48) : 'Noir';

    if (!SAFE_PRODUCT_ID.test(productId) || !slug || !nameFr || !Number.isFinite(priceFcfa) || priceFcfa < 0) {
      continue;
    }

    clean.push({
      productId,
      slug,
      nameFr,
      nameEn,
      priceFcfa: Math.round(priceFcfa),
      size,
      color,
      quantity,
      image: typeof item.image === 'string' ? item.image.slice(0, 500) : undefined,
      category,
      signNumber: typeof item.signNumber === 'string' ? item.signNumber.slice(0, 12) : undefined,
      accentColor: typeof item.accentColor === 'string' ? item.accentColor.slice(0, 16) : undefined,
    });
  }
  return clean;
}

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: 'Connexion requise' }, { status: 401 });
  }

  const data = await readAccountData(userId);
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: 'Connexion requise' }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Requête JSON invalide' }, { status: 400 });
  }

  const action = String(body.action || '');
  const current = await readAccountData(userId);

  if (action === 'toggle_favorite') {
    const productId = typeof body.productId === 'string' ? body.productId.trim() : '';
    if (!SAFE_PRODUCT_ID.test(productId)) {
      return NextResponse.json({ error: 'Identifiant produit invalide' }, { status: 400 });
    }

    const exists = current.favorites.includes(productId);
    if (!exists) {
      const store = await readStore();
      if (!store.products.some((p) => p.id === productId)) {
        return NextResponse.json({ error: 'Produit introuvable' }, { status: 404 });
      }
    }

    const nextFavs = exists
      ? current.favorites.filter((id) => id !== productId)
      : [...current.favorites, productId];

    const updated = { ...current, favorites: nextFavs, updatedAt: new Date().toISOString() };
    await writeAccountData(userId, updated);
    return NextResponse.json(updated);
  }

  if (action === 'set_favorites') {
    const rawFavs = Array.isArray(body.favorites) ? body.favorites : [];
    const nextFavs = Array.from(
      new Set(
        rawFavs
          .filter((id): id is string => typeof id === 'string')
          .map((id) => id.trim())
          .filter((id) => SAFE_PRODUCT_ID.test(id))
      )
    ).slice(0, 100);
    const updated = { ...current, favorites: nextFavs, updatedAt: new Date().toISOString() };
    await writeAccountData(userId, updated);
    return NextResponse.json(updated);
  }

  if (action === 'set_cart') {
    const nextCart = sanitizeCartItems(body.cart);
    const updated = { ...current, cart: nextCart, updatedAt: new Date().toISOString() };
    await writeAccountData(userId, updated);
    return NextResponse.json(updated);
  }

  if (action === 'clear_cart') {
    const updated = { ...current, cart: [], updatedAt: new Date().toISOString() };
    await writeAccountData(userId, updated);
    return NextResponse.json(updated);
  }

  return NextResponse.json({ error: 'Action inconnue' }, { status: 400 });
}
