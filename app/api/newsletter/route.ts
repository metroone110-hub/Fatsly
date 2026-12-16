import { NextRequest, NextResponse } from 'next/server';
import { sendNewsletterWelcomeEmail } from '@/lib/brevo';
import { verifyTurnstileToken } from '@/lib/turnstile';
import { readStore, writeStore } from '@/lib/server-store';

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

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Email invalide' }, { status: 400 });
  }

  const store = await readStore();
  const isNew = !store.newsletterEmails.includes(email);
  if (isNew) {
    store.newsletterEmails.push(email);
    await writeStore(store);
    await sendNewsletterWelcomeEmail(email);
  }

  return NextResponse.json({ ok: true });
}
