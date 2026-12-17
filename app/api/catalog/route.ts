import { NextRequest, NextResponse } from 'next/server';
import { checkSameOrigin, isAdminAuthenticated } from '@/lib/api-auth';
import { sendRestockAlertEmail } from '@/lib/brevo';
import { emitRealtimeEvent } from '@/lib/realtime-hub';
import { readStore, writeStore } from '@/lib/server-store';
import { Product } from '@/lib/types';

export async function GET() {
  const store = await readStore();
  return NextResponse.json({
    products: store.products,
    announcement: store.announcement,
  });
}

export async function PATCH(req: NextRequest) {
  if (!checkSameOrigin(req)) {
    return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  }
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Accès administrateur requis' }, { status: 401 });
  }

  const body = await req.json();
  const store = await readStore();

  if (body.announcement) {
    store.announcement = {
      textFr: String(body.announcement.textFr || store.announcement.textFr).slice(0, 140),
      textEn: String(body.announcement.textEn || store.announcement.textEn).slice(0, 140),
      active: Boolean(body.announcement.active),
    };
    await writeStore(store);
    return NextResponse.json({ announcement: store.announcement });
  }

  const { productId, available, sizeStock, priceFcfa, nameFr, nameEn, descriptionFr, modelUrl } = body;
  if (!productId || typeof productId !== 'string') {
    return NextResponse.json({ error: 'productId requis' }, { status: 400 });
  }

  const idx = store.products.findIndex((p) => p.id === productId);
  if (idx === -1) {
    return NextResponse.json({ error: 'Produit introuvable' }, { status: 404 });
  }

  const current = store.products[idx];
  const safeModelUrl =
    typeof modelUrl === 'string' && modelUrl.trim().startsWith('https://')
      ? modelUrl.trim().slice(0, 500)
      : current.modelUrl;

  const updated: Product = {
    ...current,
    available: typeof available === 'boolean' ? available : current.available,
    sizeStock:
      sizeStock && typeof sizeStock === 'object' ? sizeStock : current.sizeStock,
    priceFcfa:
      typeof priceFcfa === 'number' && priceFcfa > 0 ? priceFcfa : current.priceFcfa,
    nameFr: typeof nameFr === 'string' && nameFr.trim() ? nameFr.trim() : current.nameFr,
    nameEn: typeof nameEn === 'string' && nameEn.trim() ? nameEn.trim() : current.nameEn,
    descriptionFr:
      typeof descriptionFr === 'string' && descriptionFr.trim()
        ? descriptionFr.trim()
        : current.descriptionFr,
    modelUrl: safeModelUrl,
  };

  const becameAvailable = !current.available && updated.available;
  store.products[idx] = updated;

  let notifiedCount = 0;
  if (becameAvailable) {
    const pendingAlerts = store.restockAlerts.filter(
      (a) => a.productId === updated.id && !a.notified
    );
    for (const alert of pendingAlerts) {
      await sendRestockAlertEmail(alert, updated.slug);
      alert.notified = true;
      notifiedCount += 1;
    }
  }

  await writeStore(store);
  emitRealtimeEvent({
    orders: store.orders,
    type: 'catalog:updated',
    message: `${updated.nameFr} mis à jour`,
  });

  return NextResponse.json({ product: updated, notifiedCount });
}

export async function POST(req: NextRequest) {
  if (!checkSameOrigin(req)) {
    return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  }
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Accès administrateur requis' }, { status: 401 });
  }

  const body = await req.json();
  if (!body.nameFr || !body.category || typeof body.priceFcfa !== 'number') {
    return NextResponse.json({ error: 'Champs produit incomplets' }, { status: 400 });
  }

  const store = await readStore();
  const id = `fatsly-${Date.now()}`;
  const slug =
    String(body.nameFr)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') +
    '-' +
    String(Date.now()).slice(-4);

  const newProduct: Product = {
    id,
    slug,
    nameFr: String(body.nameFr).trim(),
    nameEn: String(body.nameEn || body.nameFr).trim(),
    category: body.category,
    gender: body.gender || 'unisexe',
    signSlug: body.signSlug || undefined,
    signNumber: body.signNumber || undefined,
    priceFcfa: Math.max(500, Math.round(body.priceFcfa)),
    descriptionFr: String(body.descriptionFr || 'Édition studio FATSLY en coton lourd.'),
    descriptionEn: String(body.descriptionEn || 'FATSLY studio edition in heavyweight cotton.'),
    fabricCareFr: '100% Coton peigné 280g/m². Lavage à 30°C sur l’envers.',
    fabricCareEn: '100% Combed cotton 280gsm. Machine wash 30°C inside out.',
    colors: [{ nameFr: 'Noir Profond', nameEn: 'Deep Black', hex: '#0A0A0A' }],
    images: body.imageUrl ? [String(body.imageUrl)] : [],
    modelUrl:
      typeof body.modelUrl === 'string' && body.modelUrl.trim().startsWith('https://')
        ? body.modelUrl.trim().slice(0, 500)
        : undefined,
    visualType: body.imageUrl ? 'photo' : 'studio-svg',
    available: Boolean(body.available),
    sizeStock: body.sizeStock || { S: 0, M: 0, L: 0, XL: 0 },
    featured: Boolean(body.featured),
    isNew: true,
    accentColor: body.accentColor || '#E10600',
    reviews: [],
  };

  store.products.unshift(newProduct);
  await writeStore(store);
  emitRealtimeEvent({
    orders: store.orders,
    type: 'catalog:updated',
    message: `Nouvelle pièce ajoutée : ${newProduct.nameFr}`,
  });

  return NextResponse.json({ product: newProduct }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  if (!checkSameOrigin(req)) {
    return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  }
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Accès administrateur requis' }, { status: 401 });
  }

  const productId = req.nextUrl.searchParams.get('id');
  if (!productId) {
    return NextResponse.json({ error: 'id requis' }, { status: 400 });
  }

  const store = await readStore();
  store.products = store.products.filter((p) => p.id !== productId);
  await writeStore(store);
  emitRealtimeEvent({
    orders: store.orders,
    type: 'catalog:updated',
    message: 'Catalogue mis à jour',
  });

  return NextResponse.json({ deleted: true });
}
