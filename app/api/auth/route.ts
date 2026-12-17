import { NextRequest, NextResponse } from 'next/server';
import {
  clearSecureSessionCookie,
  getAuthenticatedUserId,
  setSecureSessionCookie,
  USER_COOKIE_NAME,
} from '@/lib/api-auth';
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
import { createServerSupabase, isSupabaseServerConfigured } from '@/lib/supabase/server';

export async function GET() {
  if (isSupabaseServerConfigured()) {
    const supabase = await createServerSupabase();
    if (supabase) {
      const { data } = await supabase.auth.getUser();
      if (data?.user) {
        const store = await readStore();
        const existing = store.users.find((u) => u.email === data.user.email);
        if (existing) {
          return NextResponse.json({ user: sanitizeUser(existing) });
        }
        return NextResponse.json({
          user: {
            id: data.user.id,
            email: data.user.email || '',
            fullName: data.user.user_metadata?.full_name || 'Client FATSLY',
            role: 'customer',
            notifyDrops: true,
            notifyOrders: true,
            addresses: [],
            createdAt: data.user.created_at,
          },
        });
      }
    }
  }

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
  const body = await req.json();
  const action = String(body.action || '');
  const store = await readStore();

  if (action === 'logout') {
    if (isSupabaseServerConfigured()) {
      const supabase = await createServerSupabase();
      await supabase?.auth.signOut();
    }
    const res = NextResponse.json({ ok: true });
    clearSecureSessionCookie(res, USER_COOKIE_NAME);
    return res;
  }

  if (action === 'register') {
    const turnstileCheck = await verifyTurnstileToken(
      body.turnstileToken,
      req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')
    );
    if (!turnstileCheck.ok) {
      return NextResponse.json({ error: turnstileCheck.error }, { status: 403 });
    }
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

    if (store.users.some((u) => u.email === email)) {
      return NextResponse.json({ error: 'Un compte existe déjà avec cet email.' }, { status: 409 });
    }

    const otpCheck = verifyOtpChallenge(body.otpChallengeToken, email, 'register', body.otpCode);
    if (!otpCheck.ok) {
      return NextResponse.json({ error: otpCheck.error }, { status: 400 });
    }

    const newUser = {
      id: `usr-${Date.now()}`,
      email,
      fullName,
      phone: body.phone ? String(body.phone).trim() : '',
      zodiacSign: body.zodiacSign ? String(body.zodiacSign) : undefined,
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
      signToken({ userId: newUser.id, role: 'customer' })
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

    const otpCheck = verifyOtpChallenge(
      body.otpChallengeToken,
      email,
      'reset_password',
      body.otpCode
    );
    if (!otpCheck.ok) {
      return NextResponse.json({ error: otpCheck.error }, { status: 400 });
    }

    const userIdx = store.users.findIndex((u) => u.email === email);
    if (userIdx === -1) {
      return NextResponse.json(
        { error: 'Aucun compte local trouvé pour cet email.' },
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
      signToken({ userId: store.users[userIdx].id, role: store.users[userIdx].role })
    );
    return res;
  }

  if (action === 'login') {
    const turnstileCheck = await verifyTurnstileToken(
      body.turnstileToken,
      req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')
    );
    if (!turnstileCheck.ok) {
      return NextResponse.json({ error: turnstileCheck.error }, { status: 403 });
    }
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const rememberMe = Boolean(body.rememberMe);

    const user = store.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json({ error: 'Email ou mot de passe incorrect.' }, { status: 401 });
    }

    const res = NextResponse.json({ user: sanitizeUser(user) });
    setSecureSessionCookie(
      res,
      USER_COOKIE_NAME,
      signToken({ userId: user.id, role: user.role }),
      rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 24 * 7
    );
    return res;
  }

  if (action === 'google_oauth') {
    if (isSupabaseServerConfigured()) {
      const supabase = await createServerSupabase();
      if (supabase) {
        const origin = req.headers.get('origin') || process.env.NEXT_PUBLIC_APP_URL || '';
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: `${origin}/compte` },
        });
        if (!error && data?.url) {
          return NextResponse.json({ url: data.url });
        }
      }
    }
    return NextResponse.json(
      {
        error:
          'Google OAuth nécessite la configuration des variables Supabase (NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY) et le fournisseur Google dans votre tableau Supabase.',
        requiresSetup: true,
      },
      { status: 400 }
    );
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
    target.fullName = body.fullName ? String(body.fullName).trim() : target.fullName;
    target.phone = typeof body.phone === 'string' ? body.phone.trim() : target.phone;
    target.zodiacSign = typeof body.zodiacSign === 'string' ? body.zodiacSign : target.zodiacSign;
    if (typeof body.notifyDrops === 'boolean') target.notifyDrops = body.notifyDrops;
    if (typeof body.notifyOrders === 'boolean') target.notifyOrders = body.notifyOrders;
    await writeStore(store);
    return NextResponse.json({ user: sanitizeUser(target) });
  }

  if (action === 'add_address') {
    const addr = body.address;
    if (!addr || !addr.city || !addr.street) {
      return NextResponse.json({ error: 'Adresse incomplète' }, { status: 400 });
    }
    store.users[idx].addresses.push({
      id: `addr-${Date.now()}`,
      label: String(addr.label || 'Domicile'),
      fullName: String(addr.fullName || store.users[idx].fullName),
      phone: String(addr.phone || store.users[idx].phone || ''),
      city: String(addr.city),
      commune: String(addr.commune || ''),
      street: String(addr.street),
      country: String(addr.country || 'Côte d’Ivoire'),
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
    const otpCheck = verifyOtpChallenge(
      body.otpChallengeToken,
      target.email,
      'verify_email',
      body.otpCode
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
    const otpCheck = verifyOtpChallenge(
      body.otpChallengeToken,
      target.email,
      'reset_password',
      body.otpCode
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
    store.users.splice(idx, 1);
    await writeStore(store);
    const res = NextResponse.json({ deleted: true });
    clearSecureSessionCookie(res, USER_COOKIE_NAME);
    return res;
  }

  return NextResponse.json({ error: 'Action inconnue' }, { status: 400 });
}
