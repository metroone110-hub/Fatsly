import { NextRequest, NextResponse } from 'next/server';
import { sendContactEmail } from '@/lib/brevo';
import { verifyTurnstileToken } from '@/lib/turnstile';

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Requête JSON invalide.' }, { status: 400 });
  }

  const turnstileCheck = await verifyTurnstileToken(
    typeof body.turnstileToken === 'string' ? body.turnstileToken : undefined,
    req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')
  );
  if (!turnstileCheck.ok) {
    return NextResponse.json({ error: turnstileCheck.error }, { status: 403 });
  }

  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 200) : '';
  const message = typeof body.message === 'string' ? body.message.trim().slice(0, 3000) : '';

  if (name.length < 2) {
    return NextResponse.json({ error: 'Veuillez renseigner votre nom complet.' }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Adresse e-mail invalide.' }, { status: 400 });
  }
  if (message.length < 8) {
    return NextResponse.json(
      { error: 'Votre message doit contenir au moins 8 caractères.' },
      { status: 400 }
    );
  }

  const result = await sendContactEmail({ name, email, message });
  if (!result.sent && !result.skipped) {
    return NextResponse.json(
      { error: 'Impossible de transmettre votre message pour le moment.' },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    emailSent: result.sent,
  });
}
