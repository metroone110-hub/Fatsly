import { NextRequest, NextResponse } from 'next/server';
import {
  clearSecureSessionCookie,
  getAuthenticatedUserId,
  setSecureSessionCookie,
  USER_COOKIE_NAME,
} from '@/lib/api-auth';
import { verifyFirebaseIdToken } from '@/lib/firebase-token';
import {
  hashPassword,
  readStore,
  sanitizeUser,
  signToken,
  verifyPassword,
  writeStore,
} from '@/lib/server-store';
import { verifyOtpChallenge } from '@/lib/otp';
import { verifyTurnstileToken } from '@/lib/turnstile';
import { deleteAccountData } from '@/lib/account-data-store';

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ user: null });
  }

  const store = await readStore();
  const user = store.users.find((u) => u.id === userId);
  if (!user) {
    return NextResponse.json({ user: null });
  }

  return NextResponse.json({ user: sanitizeUser(user) });
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Requête JSON invalide.' }, { status: 400 });
  }

  const action = String(body.action || '');
  const store = await readStore();

  if (action === 'logout') {
    const res = NextResponse.json({ ok: true });
    clearSecureSessionCookie(res, USER_COOKIE_NAME);
    return res;
  }

  if (action === 'firebase_session') {
    const idToken = typeof body.idToken === 'string' ? body.idToken : '';
    const claims = await verifyFirebaseIdToken(idToken);
    if (!claims) {
      return NextResponse.json(
        { error: 'Jeton Firebase invalide ou expiré. Reconnectez-vous.' },
        { status: 401 }
      );
    }

    const email = claims.email || `${claims.uid}@firebase.fatsly.local`;
    const fbUserId = `fb-${claims.uid}`;
    const incomingName =
      typeof body.fullName === 'string' && body.fullName.trim()
        ? body.fullName.trim().slice(0, 120)
        : claims.name || 'Client FATSLY';
    const incomingPhone =
      typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : '';
    const incomingSign =
      typeof body.zodiacSign === 'string' && body.zodiacSign.trim()
        ? body.zodiacSign.trim().slice(0, 40)
        : undefined;
    const rememberMe = body.rememberMe !== false;

    const existingIdx = store.users.findIndex(
      (u) => u.id === fbUserId || (claims.email && u.email.toLowerCase() === claims.email)
    );

    let target;
    if (existingIdx >= 0) {
      const existing = store.users[existingIdx];
      existing.emailVerified = Boolean(existing.emailVerified || claims.emailVerified);
      if (incomingName && existing.fullName === 'Client FATSLY') {
        existing.fullName = incomingName;
      }
      if (incomingPhone && !existing.phone) {
        existing.phone = incomingPhone;
      }
      if (incomingSign && !existing.zodiacSign) {
        existing.zodiacSign = incomingSign;
      }
      target = existing;
    } else {
      target = {
        id: fbUserId,
        email,
        fullName: incomingName,
        phone: incomingPhone,
        zodiacSign: incomingSign,
        role: 'customer' as const,
        emailVerified: claims.emailVerified,
        notifyDrops: true,
        notifyOrders: true,
        addresses: [],
        createdAt: new Date().toISOString(),
        passwordHash: '',
      };
      store.users.push(target);
    }

    await writeStore(store);

    const res = NextResponse.json({ user: sanitizeUser(target) });
    setSecureSessionCookie(
      res,
      USER_COOKIE_NAME,
      await signToken({ userId: target.id, role: target.role }),
      rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 24 * 7
    );
    return res;
  }

  if (action === 'register') {
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const fullName = String(body.fullName || '').trim();
    const acceptedTerms = Boolean(body.acceptedTerms);

    if (!fullName || !email || password.length < 6 || !acceptedTerms) {
      return NextResponse.json(
        { error: 'Nom, email valide, mot de passe (6+ car.) et acceptation des conditions requis.' },
        { status: 400 }
      );
    }

    if (store.users.some((u) => u.email.toLowerCase() === email)) {
      return NextResponse.json({ error: 'Un compte existe déjà avec cet email.' }, { status: 409 });
    }

    const otpCheck = await verifyOtpChallenge(
      typeof body.otpChallengeToken === 'string' ? body.otpChallengeToken : undefined,
      email,
      'register',
      typeof body.otpCode === 'string' ? body.otpCode : undefined
    );
    if (!otpCheck.ok) {
      return NextResponse.json({ error: otpCheck.error }, { status: 400 });
    }

    if (!otpCheck.turnstileVerified) {
      const turnstileCheck = await verifyTurnstileToken(
        typeof body.turnstileToken === 'string' ? body.turnstileToken : undefined,
        req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')
      );
      if (!turnstileCheck.ok) {
        return NextResponse.json({ error: turnstileCheck.error }, { status: 403 });
      }
    }

    const newUser = {
      id: `usr-${Date.now()}`,
      email,
      fullName: fullName.slice(0, 120),
      phone: body.phone ? String(body.phone).trim().slice(0, 40) : '',
      zodiacSign: body.zodiacSign ? String(body.zodiacSign).slice(0, 40) : undefined,
      role: 'customer' as const,
      emailVerified: true,
      notifyDrops: true,
      notifyOrders: true,
      addresses: [],
      createdAt: new Date().toISOString(),
      passwordHash: hashPassword(password),
    };

    store.users.push(newUser);
    await writeStore(store);

    const res = NextResponse.json({ user: sanitizeUser(newUser) }, { status: 201 });
    setSecureSessionCookie(
      res,
      USER_COOKIE_NAME,
      await signToken({ userId: newUser.id, role: 'customer' })
    );
    return res;
  }

  if (action === 'reset_password') {
    const email = String(body.email || '').trim().toLowerCase();
    const newPassword = String(body.newPassword || '');
    if (!email || newPassword.length < 6) {
      return NextResponse.json(
        { error: 'Email et nouveau mot de passe (6+ caractères) requis.' },
        { status: 400 }
      );
    }

    const otpCheck = await verifyOtpChallenge(
      typeof body.otpChallengeToken === 'string' ? body.otpChallengeToken : undefined,
      email,
      'reset_password',
      typeof body.otpCode === 'string' ? body.otpCode : undefined
    );
    if (!otpCheck.ok) {
      return NextResponse.json({ error: otpCheck.error }, { status: 400 });
    }

    const userIdx = store.users.findIndex((u) => u.email.toLowerCase() === email);
    if (userIdx === -1) {
      return NextResponse.json(
        { error: 'Aucun compte trouvé pour cet email.' },
        { status: 404 }
      );
    }

    store.users[userIdx].passwordHash = hashPassword(newPassword);
    store.users[userIdx].emailVerified = true;
    await writeStore(store);

    const res = NextResponse.json({ user: sanitizeUser(store.users[userIdx]) });
    setSecureSessionCookie(
      res,
      USER_COOKIE_NAME,
      await signToken({ userId: store.users[userIdx].id, role: store.users[userIdx].role })
    );
    return res;
  }

  if (action === 'login') {
    const turnstileCheck = await verifyTurnstileToken(
      typeof body.turnstileToken === 'string' ? body.turnstileToken : undefined,
      req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')
    );
    if (!turnstileCheck.ok) {
      return NextResponse.json({ error: turnstileCheck.error }, { status: 403 });
    }
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const rememberMe = Boolean(body.rememberMe);

    const user = store.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json({ error: 'Email ou mot de passe incorrect.' }, { status: 401 });
    }

    const res = NextResponse.json({ user: sanitizeUser(user) });
    setSecureSessionCookie(
      res,
      USER_COOKIE_NAME,
      await signToken({ userId: user.id, role: user.role }),
      rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 24 * 7
    );
    return res;
  }

  // Protected profile actions below
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: 'Connexion requise' }, { status: 401 });
  }

  const idx = store.users.findIndex((u) => u.id === userId);
  if (idx === -1) {
    return NextResponse.json({ error: 'Compte introuvable' }, { status: 404 });
  }

  if (action === 'update_profile') {
    const target = store.users[idx];
    target.fullName = body.fullName ? String(body.fullName).trim().slice(0, 120) : target.fullName;
    target.phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : target.phone;
    target.zodiacSign = typeof body.zodiacSign === 'string' ? body.zodiacSign.slice(0, 40) : target.zodiacSign;
    if (typeof body.notifyDrops === 'boolean') target.notifyDrops = body.notifyDrops;
    if (typeof body.notifyOrders === 'boolean') target.notifyOrders = body.notifyOrders;
    await writeStore(store);
    return NextResponse.json({ user: sanitizeUser(target) });
  }

  if (action === 'add_address') {
    const addr = body.address as Record<string, unknown> | undefined;
    if (!addr || !addr.city || !addr.street) {
      return NextResponse.json({ error: 'Adresse incomplète' }, { status: 400 });
    }
    store.users[idx].addresses.push({
      id: `addr-${Date.now()}`,
      label: String(addr.label || 'Domicile').slice(0, 60),
      fullName: String(addr.fullName || store.users[idx].fullName).slice(0, 120),
      phone: String(addr.phone || store.users[idx].phone || '').slice(0, 40),
      city: String(addr.city).slice(0, 80),
      commune: String(addr.commune || '').slice(0, 80),
      street: String(addr.street).slice(0, 200),
      country: String(addr.country || 'Côte d’Ivoire').slice(0, 80),
      isDefault: store.users[idx].addresses.length === 0,
    });
    await writeStore(store);
    return NextResponse.json({ user: sanitizeUser(store.users[idx]) });
  }

  if (action === 'delete_address') {
    const addrId = String(body.addressId || '');
    store.users[idx].addresses = store.users[idx].addresses.filter((a) => a.id !== addrId);
    await writeStore(store);
    return NextResponse.json({ user: sanitizeUser(store.users[idx]) });
  }

  if (action === 'verify_email') {
    const target = store.users[idx];
    const otpCheck = await verifyOtpChallenge(
      typeof body.otpChallengeToken === 'string' ? body.otpChallengeToken : undefined,
      target.email,
      'verify_email',
      typeof body.otpCode === 'string' ? body.otpCode : undefined
    );
    if (!otpCheck.ok) {
      return NextResponse.json({ error: otpCheck.error }, { status: 400 });
    }
    target.emailVerified = true;
    await writeStore(store);
    return NextResponse.json({ user: sanitizeUser(target) });
  }

  if (action === 'change_password_otp') {
    const target = store.users[idx];
    const newPassword = String(body.newPassword || '');
    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: 'Le nouveau mot de passe doit contenir au moins 6 caractères.' },
        { status: 400 }
      );
    }
    const otpCheck = await verifyOtpChallenge(
      typeof body.otpChallengeToken === 'string' ? body.otpChallengeToken : undefined,
      target.email,
      'reset_password',
      typeof body.otpCode === 'string' ? body.otpCode : undefined
    );
    if (!otpCheck.ok) {
      return NextResponse.json({ error: otpCheck.error }, { status: 400 });
    }
    target.passwordHash = hashPassword(newPassword);
    target.emailVerified = true;
    await writeStore(store);
    return NextResponse.json({ ok: true, user: sanitizeUser(target) });
  }

  if (action === 'delete_account') {
    const deletedId = store.users[idx].id;
    store.users.splice(idx, 1);
    await writeStore(store);
    await deleteAccountData(deletedId);
    const res = NextResponse.json({ deleted: true });
    clearSecureSessionCookie(res, USER_COOKIE_NAME);
    return res;
  }

  return NextResponse.json({ error: 'Action inconnue' }, { status: 400 });
}
