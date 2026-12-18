import { NextRequest, NextResponse } from 'next/server';
import { OtpPurpose, sendOtpEmail } from '@/lib/brevo';
import { createOtpChallenge, generateSixDigitOtp } from '@/lib/otp';
import { readStore } from '@/lib/server-store';
import { verifyTurnstileToken } from '@/lib/turnstile';

const VALID_PURPOSES: OtpPurpose[] = ['register', 'reset_password', 'verify_email', 'checkout'];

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

  const email = String(body.email || '').trim().toLowerCase();
  const purposeRaw = String(body.purpose || 'register') as OtpPurpose;
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : undefined;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Adresse e-mail invalide.' }, { status: 400 });
  }
  if (!VALID_PURPOSES.includes(purposeRaw)) {
    return NextResponse.json({ error: 'Usage OTP invalide.' }, { status: 400 });
  }

  const store = await readStore();
  const existingUser = store.users.find((u) => u.email.toLowerCase() === email);

  if (purposeRaw === 'register' && existingUser) {
    return NextResponse.json(
      { error: 'Un compte FATSLY existe déjà avec cet e-mail.' },
      { status: 409 }
    );
  }

  const code = generateSixDigitOtp();
  const challengeToken = await createOtpChallenge(email, purposeRaw, code, true);

  // For password reset, only dispatch email if account exists to avoid unsolicited email spam
  if (purposeRaw === 'reset_password' && !existingUser) {
    return NextResponse.json({
      ok: true,
      challengeToken,
      expiresInSeconds: 600,
      emailSent: true,
    });
  }

  const mailRes = await sendOtpEmail({
    toEmail: email,
    code,
    purpose: purposeRaw,
    recipientName: name || existingUser?.fullName,
  });

  if (!mailRes.sent && !mailRes.skipped) {
    return NextResponse.json(
      { error: 'Impossible d’envoyer le code OTP via Brevo pour le moment.' },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    challengeToken,
    expiresInSeconds: 600,
    emailSent: mailRes.sent,
    skippedNoKey: Boolean(mailRes.skipped),
  });
}
