import { NextRequest, NextResponse } from 'next/server';
import {
  computeDemandSnapshot,
  emitRealtimeEvent,
  getRealtimeBridge,
} from '@/lib/realtime-hub';
import { readStore } from '@/lib/server-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const store = await readStore();
  const demand = computeDemandSnapshot(store.orders);
  const notifications = getRealtimeBridge().getNotifications();
  return NextResponse.json({ demand, notifications });
}

export async function POST(req: NextRequest) {
  let body: { action?: string; label?: string; lat?: number; lng?: number };
  try {
    body = (await req.json()) as { action?: string; label?: string; lat?: number; lng?: number };
  } catch {
    return NextResponse.json({ error: 'Requête JSON invalide' }, { status: 400 });
  }

  if (body.action === 'demand_request') {
    const label =
      typeof body.label === 'string' && body.label.trim()
        ? body.label.trim().slice(0, 80)
        : 'Abidjan';
    const bridge = getRealtimeBridge();
    bridge.addDemandRequest(label, body.lat, body.lng);
    const store = await readStore();
    const { demand, notification } = emitRealtimeEvent({
      orders: store.orders,
      type: 'demand:request',
      message: `Demande de livraison en direct · ${label}`,
    });
    return NextResponse.json({ ok: true, demand, notification });
  }

  return NextResponse.json({ error: 'Action inconnue' }, { status: 400 });
}
