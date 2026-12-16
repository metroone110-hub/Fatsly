'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatPrice } from '@/lib/i18n';
import { useStore } from '@/lib/store-context';

interface OrderSummaryData {
  id: string;
  trackingCode: string;
  status: string;
  paymentProvider?: string;
  city: string;
  totalFcfa: number;
  items: { nameFr: string; size: string; quantity: number; priceFcfa: number }[];
}

function ConfirmationContent() {
  const searchParams = useSearchParams();
  const { currency } = useStore();
  const orderId = searchParams.get('order') || '';
  const tracking = searchParams.get('tracking') || '';
  const [order, setOrder] = useState<OrderSummaryData | null>(null);

  useEffect(() => {
    const code = tracking || orderId;
    if (!code) return;
    fetch(`/api/orders?tracking=${encodeURIComponent(code)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.order) setOrder(d.order);
      })
      .catch(() => {});
  }, [orderId, tracking]);

  return (
    <div className="max-w-[760px] mx-auto px-5 py-16 lg:py-24">
      <div className="border border-neutral-200 p-8 sm:p-12 space-y-6 bg-white">
        <div className="flex items-center gap-3 text-[#1F4FD8]">
          <CheckCircle2 className="h-7 w-7" />
          <span className="text-xs font-bold uppercase tracking-widest">
            Commande confirmée
          </span>
        </div>

        <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight">
          Merci pour votre commande.
        </h1>

        <p className="text-sm text-neutral-600 leading-relaxed">
          Votre commande est enregistrée et préparée par notre studio à Abidjan. Conservez
          votre numéro de suivi pour consulter son avancement en temps réel.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F7F7F7] p-5 border border-neutral-200">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-neutral-500">
              Numéro de commande
            </p>
            <p className="font-mono text-base font-bold mt-1">{order?.id || orderId || 'FAT-1050'}</p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-neutral-500">
              Code de suivi
            </p>
            <p className="font-mono text-base font-bold text-[#E10600] mt-1">
              {order?.trackingCode || tracking || 'FAT-CI-1042'}
            </p>
          </div>
        </div>

        {order && (
          <div className="space-y-3 pt-4 border-t border-neutral-200">
            <h2 className="text-xs font-bold uppercase tracking-widest text-neutral-500">
              Détail des articles
            </h2>
            {order.items.map((it, idx) => (
              <div key={idx} className="flex justify-between text-sm">
                <span>
                  {it.nameFr} ({it.size}) × {it.quantity}
                </span>
                <span className="font-bold tabular-nums">
                  {formatPrice(it.priceFcfa * it.quantity, currency)}
                </span>
              </div>
            ))}
            <div className="flex justify-between text-base font-extrabold pt-3 border-t border-neutral-200">
              <span>Total ({order.paymentProvider})</span>
              <span className="tabular-nums">{formatPrice(order.totalFcfa, currency)}</span>
            </div>
          </div>
        )}

        <div className="pt-4 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href={`/suivi?code=${encodeURIComponent(order?.trackingCode || tracking || orderId)}`}>
              <Package className="h-4 w-4" />
              <span>Suivre ma commande</span>
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/collection">Retour à la boutique</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function ConfirmationPage() {
  return (
    <Suspense fallback={<div className="max-w-[760px] mx-auto px-5 py-20 text-sm">Chargement...</div>}>
      <ConfirmationContent />
    </Suspense>
  );
}
