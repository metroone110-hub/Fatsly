import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/api-auth';
import { verifyTurnstileToken } from '@/lib/turnstile';
import { readStore, writeStore } from '@/lib/server-store';

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  }
  const store = await readStore();
  return NextResponse.json({ alerts: store.restockAlerts });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const turnstileCheck = await verifyTurnstileToken(
    body.turnstileToken,
    req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')
  );
  if (!turnstileCheck.ok) {
    return NextResponse.json({ error: turnstileCheck.error }, { status: 403 });
  }

  const email = String(body.email || '').trim().toLowerCase();
  const productId = String(body.productId || '').trim();
  const size = String(body.size || 'L').trim();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Adresse email invalide' }, { status: 400 });
  }
  if (!productId) {
    return NextResponse.json({ error: 'Produit requis' }, { status: 400 });
  }

  const store = await readStore();
  const product = store.products.find((p) => p.id === productId);
  if (!product) {
    return NextResponse.json({ error: 'Produit introuvable' }, { status: 404 });
  }

  const exists = store.restockAlerts.some(
    (a) => a.email === email && a.productId === productId && a.size === size
  );

  if (!exists) {
    store.restockAlerts.unshift({
      id: `alert-${Date.now()}`,
      productId,
      productName: product.nameFr,
      size,
      email,
      createdAt: new Date().toISOString(),
      notified: false,
    });
    await writeStore(store);
  }

  return NextResponse.json({ ok: true, message: 'Inscription enregistrée.' }, { status: 201 });
}
