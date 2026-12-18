import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { getAuthenticatedUserId } from '@/lib/api-auth';
import { sendOrderConfirmationEmail } from '@/lib/brevo';
import { emitRealtimeEvent } from '@/lib/realtime-hub';
import { verifyTurnstileToken } from '@/lib/turnstile';
import { hashPassword, readStore, sanitizeUser, signToken, writeStore } from '@/lib/server-store';
import { setSecureSessionCookie, USER_COOKIE_NAME } from '@/lib/api-auth';
import { CartItem, Order, ShippingCoordinates } from '@/lib/types';

export async function GET(req: NextRequest) {
  const validatePromo = req.nextUrl.searchParams.get('validatePromo');
  const tracking = req.nextUrl.searchParams.get('tracking');
  const store = await readStore();

  if (validatePromo) {
    const code = validatePromo.trim().toUpperCase();
    const found = store.promoCodes.find((p) => p.code === code && p.active);
    if (!found) {
      return NextResponse.json({ valid: false, discountPercent: 0 });
    }
    return NextResponse.json({ valid: true, discountPercent: found.discountPercent });
  }

  if (tracking) {
    const clean = tracking.trim().toUpperCase();
    const order = store.orders.find(
      (o) => o.trackingCode.toUpperCase() === clean || o.id.toUpperCase() === clean
    );
    if (!order) {
      return NextResponse.json({ error: 'Commande introuvable' }, { status: 404 });
    }
    return NextResponse.json({
      order: {
        id: order.id,
        trackingCode: order.trackingCode,
        status: order.status,
        paymentMethod: order.paymentMethod,
        paymentProvider: order.paymentProvider,
        paymentStatus: order.paymentStatus,
        city: order.shippingAddress.city,
        commune: order.shippingAddress.commune,
        items: order.items,
        totalFcfa: order.totalFcfa,
        createdAt: order.createdAt,
      },
    });
  }

  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ orders: [] });
  }
  const user = store.users.find((u) => u.id === userId);
  const userOrders = store.orders.filter(
    (o) => o.userId === userId || (user && o.customerEmail === user.email)
  );
  return NextResponse.json({ orders: userOrders });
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

  const store = await readStore();

  const itemsInput = Array.isArray(body.items) ? body.items : [];
  if (itemsInput.length === 0) {
    return NextResponse.json({ error: 'Votre panier est vide' }, { status: 400 });
  }

  const shipping = body.shippingAddress || {};
  if (!shipping.fullName || !shipping.email || !shipping.phone || !shipping.city || !shipping.street) {
    return NextResponse.json({ error: 'Veuillez compléter votre adresse de livraison' }, { status: 400 });
  }

  // Server-authoritative item validation & pricing
  const validatedItems: CartItem[] = [];
  let subtotalFcfa = 0;

  for (const raw of itemsInput) {
    const product = store.products.find((p) => p.id === raw.productId);
    if (!product) {
      return NextResponse.json({ error: `Produit introuvable: ${raw.productId}` }, { status: 400 });
    }
    if (!product.available) {
      return NextResponse.json(
        { error: `${product.nameFr} est actuellement indisponible.` },
        { status: 400 }
      );
    }
    const qty = Math.max(1, Math.min(20, Number(raw.quantity) || 1));
    const size = String(raw.size || 'Unique');
    const availableStock = product.sizeStock[size] ?? 0;
    if (availableStock <= 0) {
      return NextResponse.json(
        { error: `Taille ${size} indisponible pour ${product.nameFr}.` },
        { status: 400 }
      );
    }

    validatedItems.push({
      productId: product.id,
      slug: product.slug,
      nameFr: product.nameFr,
      nameEn: product.nameEn,
      priceFcfa: product.priceFcfa,
      size,
      color: String(raw.color || product.colors[0]?.nameFr || 'Noir'),
      quantity: qty,
      image: product.images[0],
      category: product.category,
      signNumber: product.signNumber,
      accentColor: product.accentColor,
    });
    subtotalFcfa += product.priceFcfa * qty;
  }

  // Promo calculation server-side
  let discountFcfa = 0;
  let appliedPromo: string | undefined;
  if (body.promoCode) {
    const cleanCode = String(body.promoCode).trim().toUpperCase();
    const promo = store.promoCodes.find((p) => p.code === cleanCode && p.active);
    if (promo) {
      discountFcfa = Math.round((subtotalFcfa * promo.discountPercent) / 100);
      appliedPromo = promo.code;
      promo.usesCount += 1;
    }
  }

  // Shipping fee rules (Côte d'Ivoire & International)
  const country = String(shipping.country || 'Côte d’Ivoire');
  const city = String(shipping.city || '').toLowerCase();
  const afterDiscount = Math.max(0, subtotalFcfa - discountFcfa);
  let shippingFcfa = 0;
  if (afterDiscount < 50000) {
    if (country.toLowerCase().includes('ivoire')) {
      shippingFcfa = city.includes('abidjan') ? 2000 : 4000;
    } else {
      shippingFcfa = 12000;
    }
  }
  const totalFcfa = afterDiscount + shippingFcfa;

  const paymentMethod = body.paymentMethod as Order['paymentMethod'];
  if (!['mobile_money', 'stripe', 'cod'].includes(paymentMethod)) {
    return NextResponse.json({ error: 'Moyen de paiement invalide' }, { status: 400 });
  }

  const orderId = `FAT-${Math.floor(1050 + Math.random() * 8900)}`;
  const trackingCode = `FAT-CI-${Math.floor(10000 + Math.random() * 89999)}`;

  let userId = await getAuthenticatedUserId();

  // Optional post-guest account creation
  let createdUserPayload = null;
  if (!userId && body.createAccountPassword && String(body.createAccountPassword).length >= 6) {
    const emailLower = String(shipping.email).trim().toLowerCase();
    const existing = store.users.find((u) => u.email === emailLower);
    if (!existing) {
      const newUserId = `usr-${Date.now()}`;
      const newUser = {
        id: newUserId,
        email: emailLower,
        fullName: String(shipping.fullName).trim(),
        phone: String(shipping.phone).trim(),
        role: 'customer' as const,
        notifyDrops: true,
        notifyOrders: true,
        addresses: [
          {
            id: `addr-${Date.now()}`,
            label: 'Principal',
            fullName: String(shipping.fullName).trim(),
            phone: String(shipping.phone).trim(),
            city: String(shipping.city).trim(),
            commune: String(shipping.commune || '').trim(),
            street: String(shipping.street).trim(),
            country,
            isDefault: true,
          },
        ],
        createdAt: new Date().toISOString(),
        passwordHash: hashPassword(String(body.createAccountPassword)),
      };
      store.users.push(newUser);
      userId = newUserId;
      createdUserPayload = sanitizeUser(newUser);
    }
  }

  let coordinates: ShippingCoordinates | undefined;
  if (
    shipping.coordinates &&
    typeof shipping.coordinates === 'object' &&
    Number.isFinite(Number(shipping.coordinates.lat)) &&
    Number.isFinite(Number(shipping.coordinates.lng))
  ) {
    const lat = Number(shipping.coordinates.lat);
    const lng = Number(shipping.coordinates.lng);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      coordinates = {
        lat,
        lng,
        placeId:
          typeof shipping.coordinates.placeId === 'string'
            ? shipping.coordinates.placeId.slice(0, 120)
            : undefined,
        formattedAddress:
          typeof shipping.coordinates.formattedAddress === 'string'
            ? shipping.coordinates.formattedAddress.slice(0, 240)
            : undefined,
      };
    }
  }

  const newOrder: Order = {
    id: orderId,
    trackingCode,
    userId: userId ?? undefined,
    customerEmail: String(shipping.email).trim().toLowerCase(),
    customerName: String(shipping.fullName).trim(),
    customerPhone: String(shipping.phone).trim(),
    shippingAddress: {
      fullName: String(shipping.fullName).trim(),
      email: String(shipping.email).trim().toLowerCase(),
      phone: String(shipping.phone).trim(),
      city: String(shipping.city).trim(),
      commune: String(shipping.commune || '').trim(),
      street: String(shipping.street).trim(),
      country,
      notes: shipping.notes ? String(shipping.notes).trim() : undefined,
      coordinates,
    },
    items: validatedItems,
    subtotalFcfa,
    discountFcfa,
    shippingFcfa,
    totalFcfa,
    promoCode: appliedPromo,
    paymentMethod,
    paymentProvider:
      paymentMethod === 'mobile_money'
        ? String(body.mobileProvider || 'Wave')
        : paymentMethod === 'stripe'
          ? 'Stripe Card'
          : 'Paiement à la livraison',
    paymentStatus: paymentMethod === 'cod' ? 'pending' : 'paid',
    status: paymentMethod === 'cod' ? 'en_attente' : 'payee',
    createdAt: new Date().toISOString(),
  };

  // Optional real Stripe Checkout Session if STRIPE_SECRET_KEY is configured
  let stripeCheckoutUrl: string | undefined;
  if (paymentMethod === 'stripe' && process.env.STRIPE_SECRET_KEY) {
    try {
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
      const origin = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || req.nextUrl.origin;
      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        customer_email: newOrder.customerEmail,
        line_items: validatedItems.map((item) => ({
          price_data: {
            currency: 'xof',
            product_data: { name: `${item.nameFr} (${item.size})` },
            unit_amount: item.priceFcfa,
          },
          quantity: item.quantity,
        })),
        success_url: `${origin}/confirmation?order=${orderId}&tracking=${trackingCode}`,
        cancel_url: `${origin}/checkout`,
      });
      if (session.url) {
        stripeCheckoutUrl = session.url;
        newOrder.paymentStatus = 'pending';
        newOrder.status = 'en_attente';
      }
    } catch {
      // Fallback gracefully if Stripe key is invalid/test
    }
  }

  // Decrement stock
  for (const item of validatedItems) {
    const prod = store.products.find((p) => p.id === item.productId);
    if (prod && typeof prod.sizeStock[item.size] === 'number') {
      prod.sizeStock[item.size] = Math.max(0, prod.sizeStock[item.size] - item.quantity);
    }
  }

  store.orders.unshift(newOrder);
  await writeStore(store);

  emitRealtimeEvent({
    orders: store.orders,
    type: 'order:created',
    orderId: newOrder.id,
    trackingCode: newOrder.trackingCode,
    status: newOrder.status,
    message: `Nouvelle commande ${newOrder.id} · ${newOrder.shippingAddress.city}`,
  });

  const emailResult = await sendOrderConfirmationEmail(newOrder);

  const response = NextResponse.json(
    {
      order: newOrder,
      redirectUrl: stripeCheckoutUrl,
      createdUser: createdUserPayload,
      emailSent: emailResult.sent,
    },
    { status: 201 }
  );

  if (createdUserPayload) {
    setSecureSessionCookie(
      response,
      USER_COOKIE_NAME,
      await signToken({ userId: createdUserPayload.id, role: 'customer' })
    );
  }

  return response;
}
