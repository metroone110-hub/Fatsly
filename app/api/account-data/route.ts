import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/api-auth';
import {
  getAccountData,
  sanitizeCartItems,
  sanitizeFavorites,
  saveAccountData,
  toggleAccountFavorite,
} from '@/lib/account-data-store';

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: 'Connexion requise' }, { status: 401 });
  }

  const data = await getAccountData(userId);
  return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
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
    return NextResponse.json({ error: 'Requête JSON invalide.' }, { status: 400 });
  }

  const action = String(body.action || '');

  if (action === 'toggle_favorite') {
    const updated = await toggleAccountFavorite(userId, String(body.productId || ''));
    if (!updated) {
      return NextResponse.json({ error: 'Identifiant produit invalide.' }, { status: 400 });
    }
    return NextResponse.json(updated);
  }

  if (action === 'set_favorites') {
    const current = await getAccountData(userId);
    const updated = await saveAccountData(userId, {
      favorites: sanitizeFavorites(body.favorites),
      cart: current.cart,
    });
    return NextResponse.json(updated);
  }

  if (action === 'set_cart') {
    const current = await getAccountData(userId);
    const updated = await saveAccountData(userId, {
      favorites: current.favorites,
      cart: sanitizeCartItems(body.cart),
    });
    return NextResponse.json(updated);
  }

  if (action === 'clear_cart') {
    const current = await getAccountData(userId);
    const updated = await saveAccountData(userId, {
      favorites: current.favorites,
      cart: [],
    });
    return NextResponse.json(updated);
  }

  return NextResponse.json({ error: 'Action inconnue.' }, { status: 400 });
}
