import { NextRequest, NextResponse } from 'next/server';
import { readStore, writeStore } from '@/lib/server-store';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const email = String(body.email || '').trim().toLowerCase();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Email invalide' }, { status: 400 });
  }

  const store = await readStore();
  if (!store.newsletterEmails.includes(email)) {
    store.newsletterEmails.push(email);
    await writeStore(store);
  }

  return NextResponse.json({ ok: true });
}
