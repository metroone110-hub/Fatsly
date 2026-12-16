import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/api-auth';
import { readStore, writeStore } from '@/lib/server-store';
import { verifyTurnstileToken } from '@/lib/turnstile';
import { ProductReview } from '@/lib/types';

function sanitizePhotoUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    if (trimmed.length <= 550000) {
      return trimmed;
    }
    return undefined;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 500);
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export async function GET(req: NextRequest) {
  const productId = req.nextUrl.searchParams.get('productId');
  const store = await readStore();
  if (!productId) {
    return NextResponse.json({ error: 'productId requis' }, { status: 400 });
  }
  const product = store.products.find((p) => p.id === productId || p.slug === productId);
  if (!product) {
    return NextResponse.json({ error: 'Produit introuvable' }, { status: 404 });
  }
  return NextResponse.json({ reviews: product.reviews || [] });
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Requête JSON invalide' }, { status: 400 });
  }

  const turnstileCheck = await verifyTurnstileToken(
    typeof body.turnstileToken === 'string' ? body.turnstileToken : undefined,
    req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')
  );
  if (!turnstileCheck.ok) {
    return NextResponse.json({ error: turnstileCheck.error }, { status: 403 });
  }

  const productId = String(body.productId || '').trim();
  const author = String(body.author || '').trim().slice(0, 60);
  const comment = String(body.comment || '').trim().slice(0, 600);
  const rating = Math.round(Number(body.rating));
  const trackingCodeInput = String(body.trackingCode || '').trim().toUpperCase();
  const emailInput = String(body.email || '').trim().toLowerCase();
  const photoUrl = sanitizePhotoUrl(body.photoUrl);

  if (!productId || author.length < 2 || comment.length < 10) {
    return NextResponse.json(
      { error: 'Nom (2+ car.) et commentaire détaillé (10+ car.) requis.' },
      { status: 400 }
    );
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return NextResponse.json({ error: 'Note invalide (1 à 5 étoiles).' }, { status: 400 });
  }

  const store = await readStore();
  const prodIdx = store.products.findIndex((p) => p.id === productId);
  if (prodIdx === -1) {
    return NextResponse.json({ error: 'Produit introuvable' }, { status: 404 });
  }

  const userId = await getAuthenticatedUserId();
  const currentUser = userId ? store.users.find((u) => u.id === userId) : undefined;

  // Verify real purchase against persisted orders (exclude cancelled orders)
  const matchingOrder = store.orders.find((ord) => {
    if (ord.status === 'annulee') return false;
    const boughtProduct = ord.items.some((it) => it.productId === productId);
    if (!boughtProduct) return false;

    if (
      currentUser &&
      (ord.userId === currentUser.id ||
        ord.customerEmail.toLowerCase() === currentUser.email.toLowerCase())
    ) {
      return true;
    }

    if (trackingCodeInput && emailInput) {
      const codeMatches =
        ord.trackingCode.toUpperCase() === trackingCodeInput ||
        ord.id.toUpperCase() === trackingCodeInput;
      const emailMatches = ord.customerEmail.toLowerCase() === emailInput;
      return codeMatches && emailMatches;
    }

    return false;
  });

  if (!matchingOrder) {
    return NextResponse.json(
      {
        error:
          'Seuls les clients ayant commandé cette pièce peuvent publier un avis vérifié. Connectez-vous ou indiquez votre email + code de suivi (ex: FAT-CI-...).',
      },
      { status: 403 }
    );
  }

  const existingDuplicate = (store.products[prodIdx].reviews || []).some(
    (r) => r.orderTrackingCode && r.orderTrackingCode === matchingOrder.trackingCode
  );
  if (existingDuplicate) {
    return NextResponse.json(
      { error: 'Un avis vérifié a déjà été publié pour cette commande.' },
      { status: 409 }
    );
  }

  const newReview: ProductReview = {
    id: `rev-${Date.now()}`,
    productId,
    author,
    rating,
    comment,
    photoUrl,
    orderTrackingCode: matchingOrder.trackingCode,
    verified: true,
    date: new Date().toISOString().slice(0, 10),
  };

  store.products[prodIdx].reviews = [
    newReview,
    ...(store.products[prodIdx].reviews || []),
  ];
  await writeStore(store);

  return NextResponse.json({ review: newReview }, { status: 201 });
}
