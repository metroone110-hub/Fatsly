'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Check, Package, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatPrice } from '@/lib/i18n';
import { useRealtime } from '@/lib/realtime-client';
import { useStore } from '@/lib/store-context';
import { OrderStatus } from '@/lib/types';

interface TrackedOrder {
  id: string;
  trackingCode: string;
  status: OrderStatus;
  paymentProvider?: string;
  city: string;
  commune?: string;
  totalFcfa: number;
  createdAt: string;
  items: { nameFr: string; size: string; quantity: number }[];
}

const STEPS: { id: OrderStatus; label: string }[] = [
  { id: 'en_attente', label: 'Commande enregistrée' },
  { id: 'payee', label: 'Paiement validé' },
  { id: 'expediee', label: 'Expédiée' },
  { id: 'livree', label: 'Livrée' },
];

function SuiviContent() {
  const searchParams = useSearchParams();
  const { currency } = useStore();
  const { wsConnected } = useRealtime();
  const [code, setCode] = useState(searchParams.get('code') || 'FAT-CI-1042');
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const lookup = async (target: string) => {
    if (!target.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/orders?tracking=${encodeURIComponent(target.trim())}`);
      const data = await res.json();
      if (!res.ok) {
        setOrder(null);
        setError(data.error || 'Aucune commande trouvée avec ce code.');
      } else {
        setOrder(data.order);
      }
    } catch {
      setError('Erreur réseau.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initial = searchParams.get('code');
    if (!initial) return;
    fetch(`/api/orders?tracking=${encodeURIComponent(initial.trim())}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.order) setOrder(data.order);
      })
      .catch(() => {});
  }, [searchParams]);

  useEffect(() => {
    const onRealtime = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{
          type?: string;
          trackingCode?: string;
          orderId?: string;
          status?: OrderStatus;
        }>
      ).detail;
      if (detail?.type !== 'order:status_updated' || !detail.status) return;
      setOrder((prev) => {
        if (!prev) return prev;
        if (
          prev.trackingCode.toUpperCase() === (detail.trackingCode || '').toUpperCase() ||
          prev.id.toUpperCase() === (detail.orderId || '').toUpperCase()
        ) {
          return { ...prev, status: detail.status! };
        }
        return prev;
      });
    };
    window.addEventListener('fatsly-realtime-event', onRealtime);
    return () => window.removeEventListener('fatsly-realtime-event', onRealtime);
  }, []);

  const activeIdx = order ? STEPS.findIndex((s) => s.id === order.status) : -1;

  return (
    <div className="max-w-[900px] mx-auto px-5 sm:px-8 py-12 lg:py-20">
      <div className="pb-8 border-b border-neutral-200 mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#1F4FD8]">
            Suivi en temps réel
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold uppercase tracking-tight mt-1">
            Suivi de commande
          </h1>
          <p className="text-sm text-neutral-600 mt-2">
            Entrez votre numéro de commande ou code de suivi (ex: <span className="font-mono font-semibold">FAT-CI-1042</span>).
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-3 py-1.5 bg-[#F7F7F7] border border-neutral-200">
          <span className={`h-2 w-2 rounded-full ${wsConnected ? 'bg-[#10B981]' : 'bg-amber-400'}`} />
          <span>{wsConnected ? 'WebSocket Live connecté' : 'Synchronisation active'}</span>
        </span>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          lookup(code);
        }}
        className="flex flex-col sm:flex-row gap-3 mb-10"
      >
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="FAT-CI-1042"
          className="h-12 font-mono uppercase flex-1"
        />
        <Button type="submit" size="lg" disabled={loading} className="h-12">
          <Search className="h-4 w-4" />
          <span>{loading ? 'Recherche...' : 'Rechercher'}</span>
        </Button>
      </form>

      {error && (
        <div className="p-4 border border-[#E10600] text-sm font-medium text-[#E10600]">
          {error}
        </div>
      )}

      {order && (
        <div className="border border-neutral-200 p-6 sm:p-8 space-y-8 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-neutral-200">
            <div>
              <p className="text-xs font-mono text-neutral-500">
                {order.id} · {order.trackingCode}
              </p>
              <h2 className="font-display text-xl font-extrabold uppercase mt-1">
                Destination : {order.city} {order.commune ? `(${order.commune})` : ''}
              </h2>
            </div>
            <span className="text-lg font-extrabold tabular-nums">
              {formatPrice(order.totalFcfa, currency)}
            </span>
          </div>

          {/* Stepper */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {STEPS.map((step, i) => {
              const done = i <= activeIdx;
              return (
                <div
                  key={step.id}
                  className={`p-4 border ${
                    done ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white' : 'border-neutral-200 text-neutral-400'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-xs">0{i + 1}</span>
                    {done ? <Check className="h-4 w-4" /> : <Package className="h-4 w-4" />}
                  </div>
                  <p className="text-xs font-bold uppercase tracking-wider">{step.label}</p>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-neutral-200 space-y-2 text-sm">
            <p className="text-xs font-bold uppercase tracking-widest text-neutral-500">
              Articles expédiés
            </p>
            {order.items.map((it, idx) => (
              <p key={idx} className="font-medium">
                • {it.nameFr} — Taille {it.size} (×{it.quantity})
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function SuiviPage() {
  return (
    <Suspense fallback={<div className="max-w-[900px] mx-auto px-5 py-20 text-sm">Chargement...</div>}>
      <SuiviContent />
    </Suspense>
  );
}
