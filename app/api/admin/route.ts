import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  checkSameOrigin,
  clearSecureSessionCookie,
  isAdminAuthenticated,
  needsAdminInitialSetup,
  setSecureSessionCookie,
  timingSafeStringMatch,
} from '@/lib/api-auth';
import { sendOrderStatusEmail, sendRestockAlertEmail } from '@/lib/brevo';
import { emitRealtimeEvent } from '@/lib/realtime-hub';
import { hashPassword, readStore, sanitizeUser, signToken, verifyPassword, writeStore } from '@/lib/server-store';

export async function GET() {
  const authed = await isAdminAuthenticated();
  if (!authed) {
    return NextResponse.json({
      authenticated: false,
      needsSetup: await needsAdminInitialSetup(),
    });
  }

  const store = await readStore();
  const totalSalesFcfa = store.orders
    .filter((o) => o.status !== 'annulee')
    .reduce((acc, o) => acc + o.totalFcfa, 0);

  return NextResponse.json({
    authenticated: true,
    stats: {
      totalSalesFcfa,
      ordersCount: store.orders.length,
      productsCount: store.products.length,
      availableCount: store.products.filter((p) => p.available).length,
      restockAlertsCount: store.restockAlerts.length,
      customersCount: store.users.length,
    },
    orders: store.orders,
    promoCodes: store.promoCodes,
    restockAlerts: store.restockAlerts,
    customers: store.users.map(sanitizeUser),
    announcement: store.announcement,
    newsletterCount: store.newsletterEmails.length,
  });
}

export async function POST(req: NextRequest) {
  if (!checkSameOrigin(req)) {
    return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  }

  const body = await req.json();
  const action = String(body.action || '');
  const store = await readStore();

  if (action === 'logout') {
    const res = NextResponse.json({ ok: true });
    clearSecureSessionCookie(res, ADMIN_COOKIE_NAME);
    return res;
  }

  if (action === 'setup') {
    if (!await needsAdminInitialSetup()) {
      return NextResponse.json({ error: 'Accès admin déjà configuré.' }, { status: 400 });
    }
    const password = String(body.password || '');
    if (password.length < 8) {
      return NextResponse.json(
        { error: 'Le mot de passe administrateur doit contenir au moins 8 caractères.' },
        { status: 400 }
      );
    }
    store.adminPasscodeHash = hashPassword(password);
    await writeStore(store);

    const res = NextResponse.json({ authenticated: true });
    setSecureSessionCookie(res, ADMIN_COOKIE_NAME, await signToken({ role: 'admin' }));
    return res;
  }

  if (action === 'login') {
    const password = String(body.password || '');
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();

    let valid = false;
    if (envPasscode && envPasscode.length > 0) {
      valid = timingSafeStringMatch(password, envPasscode);
    } else if (store.adminPasscodeHash) {
      valid = verifyPassword(password, store.adminPasscodeHash);
    }

    if (!valid) {
      return NextResponse.json({ error: 'Mot de passe administrateur invalide.' }, { status: 401 });
    }

    const res = NextResponse.json({ authenticated: true });
    setSecureSessionCookie(res, ADMIN_COOKIE_NAME, await signToken({ role: 'admin' }));
    return res;
  }

  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  }

  if (action === 'update_order_status') {
    const { orderId, status } = body;
    const order = store.orders.find((o) => o.id === orderId);
    if (!order) {
      return NextResponse.json({ error: 'Commande introuvable' }, { status: 404 });
    }
    if (['en_attente', 'payee', 'expediee', 'livree', 'annulee'].includes(status)) {
      order.status = status;
      if (status === 'payee' || status === 'expediee' || status === 'livree') {
        order.paymentStatus = 'paid';
      }
      await writeStore(store);
      emitRealtimeEvent({
        orders: store.orders,
        type: 'order:status_updated',
        orderId: order.id,
        trackingCode: order.trackingCode,
        status: order.status,
        message: `Commande ${order.trackingCode} : statut ${order.status.replace('_', ' ')}`,
      });
      const emailResult = await sendOrderStatusEmail(order);
      return NextResponse.json({ order, emailSent: emailResult.sent });
    }
    return NextResponse.json({ error: 'Statut invalide' }, { status: 400 });
  }

  if (action === 'create_promo') {
    const code = String(body.code || '').trim().toUpperCase();
    const discountPercent = Number(body.discountPercent);
    if (!code || isNaN(discountPercent) || discountPercent < 1 || discountPercent > 90) {
      return NextResponse.json({ error: 'Code ou pourcentage invalide (1–90%)' }, { status: 400 });
    }
    if (store.promoCodes.some((p) => p.code === code)) {
      return NextResponse.json({ error: 'Ce code existe déjà' }, { status: 409 });
    }
    store.promoCodes.unshift({ code, discountPercent, active: true, usesCount: 0 });
    await writeStore(store);
    return NextResponse.json({ promoCodes: store.promoCodes });
  }

  if (action === 'toggle_promo') {
    const code = String(body.code || '').trim().toUpperCase();
    const promo = store.promoCodes.find((p) => p.code === code);
    if (promo) {
      promo.active = !promo.active;
      await writeStore(store);
    }
    return NextResponse.json({ promoCodes: store.promoCodes });
  }

  if (action === 'mark_restock_notified') {
    const alertId = String(body.alertId || '');
    const alert = store.restockAlerts.find((a) => a.id === alertId);
    let emailSent = false;
    if (alert) {
      const prod = store.products.find((p) => p.id === alert.productId);
      const emailResult = await sendRestockAlertEmail(alert, prod?.slug || '');
      emailSent = emailResult.sent;
      alert.notified = true;
      await writeStore(store);
    }
    return NextResponse.json({ restockAlerts: store.restockAlerts, emailSent });
  }

  return NextResponse.json({ error: 'Action inconnue' }, { status: 400 });
}
