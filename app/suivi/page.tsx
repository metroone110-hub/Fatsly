'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Check, Clock, Package, Search, ShieldCheck, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RadarGpsMap } from '@/components/RadarGpsMap';
import {
  FirebaseShipment,
  subscribeFirebaseShipment,
} from '@/lib/firebase';
import { formatPrice } from '@/lib/i18n';
import { useRealtime } from '@/lib/realtime-client';
import { useStore } from '@/lib/store-context';
import { OrderStatus } from '@/lib/types';

interface TrackedOrderView {
  id: string;
  trackingCode: string;
  status: OrderStatus;
  adminValidated: boolean;
  city: string;
  commune?: string;
  totalFcfa: number;
  itemCount?: number;
  items?: { nameFr: string; size: string; quantity: number }[];
  clientCoords?: { lat: number; lng: number } | null;
  courierCoords?: { lat: number; lng: number } | null;
  etaMinutes?: number;
  statusNote?: string;
  source: 'firebase' | 'server';
}

const STEPS: { id: OrderStatus; label: string }[] = [
  { id: 'en_attente', label: 'Commande enregistrée' },
  { id: 'payee', label: 'Validée par FATSLY' },
  { id: 'expediee', label: 'Expédiée (GPS actif)' },
  { id: 'livree', label: 'Livrée' },
];

function mapShipmentToView(s: FirebaseShipment): TrackedOrderView {
  return {
    id: s.orderId,
    trackingCode: s.trackingCode,
    status: s.status,
    adminValidated: s.adminValidated,
    city: s.city,
    commune: s.commune,
    totalFcfa: s.totalFcfa,
    itemCount: s.itemCount,
    clientCoords:
      typeof s.clientLat === 'number' && typeof s.clientLng === 'number'
        ? { lat: s.clientLat, lng: s.clientLng }
        : null,
    courierCoords:
      typeof s.courierLat === 'number' && typeof s.courierLng === 'number'
        ? { lat: s.courierLat, lng: s.courierLng }
        : null,
    etaMinutes: s.etaMinutes,
    statusNote: s.statusNote,
    source: 'firebase',
  };
}

function SuiviContent() {
  const searchParams = useSearchParams();
  const { currency, locale } = useStore();
  const { realtimeLive } = useRealtime();
  const initialParam = (searchParams.get('code') || '').trim().toUpperCase();

  const [code, setCode] = useState(initialParam);
  const [activeTrackingCode, setActiveTrackingCode] = useState(initialParam);
  const [order, setOrder] = useState<TrackedOrderView | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [fbLive, setFbLive] = useState(false);

  // Real-time Firestore listener on /shipments/{activeTrackingCode}
  useEffect(() => {
    const clean = activeTrackingCode.trim().toUpperCase();
    if (!clean) return;

    let cancelled = false;
    let fallbackTried = false;

    Promise.resolve().then(() => {
      if (!cancelled) {
        setLoading(true);
        setError('');
      }
    });

    const unsub = subscribeFirebaseShipment(
      clean,
      (shipment) => {
        if (cancelled) return;
        if (shipment) {
          setOrder(mapShipmentToView(shipment));
          setError('');
          setLoading(false);
          return;
        }

        // Fallback to server API once (for legacy/non-Firebase OTP orders)
        if (!fallbackTried) {
          fallbackTried = true;
          fetch(`/api/orders?tracking=${encodeURIComponent(clean)}`, { cache: 'no-store' })
            .then(async (res) => {
              if (cancelled) return;
              if (!res.ok) {
                setOrder(null);
                setError(
                  'Colis introuvable. Vérifiez votre code de suivi (ex : FAT-CI-50717).'
                );
                return;
              }
              const data = (await res.json()) as {
                order?: {
                  id: string;
                  trackingCode: string;
                  status: OrderStatus;
                  city: string;
                  commune?: string;
                  totalFcfa: number;
                  items?: { nameFr: string; size: string; quantity: number }[];
                };
              };
              if (data.order) {
                setOrder({
                  id: data.order.id,
                  trackingCode: data.order.trackingCode,
                  status: data.order.status,
                  adminValidated:
                    data.order.status === 'payee' ||
                    data.order.status === 'expediee' ||
                    data.order.status === 'livree',
                  city: data.order.city,
                  commune: data.order.commune,
                  totalFcfa: data.order.totalFcfa,
                  items: data.order.items,
                  source: 'server',
                });
                setError('');
              }
            })
            .catch(() => {
              if (!cancelled) {
                setError('Erreur réseau lors de la vérification du colis.');
              }
            })
            .finally(() => {
              if (!cancelled) setLoading(false);
            });
        } else {
          setLoading(false);
        }
      },
      () => {
        if (!cancelled) setFbLive(true);
      }
    );

    return () => {
      cancelled = true;
      unsub();
    };
  }, [activeTrackingCode]);

  // Also listen for local WebSocket status updates when on server fallback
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
          return {
            ...prev,
            status: detail.status!,
            adminValidated:
              detail.status === 'payee' ||
              detail.status === 'expediee' ||
              detail.status === 'livree',
          };
        }
        return prev;
      });
    };
    window.addEventListener('fatsly-realtime-event', onRealtime);
    return () => window.removeEventListener('fatsly-realtime-event', onRealtime);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return;
    setActiveTrackingCode(cleaned);
  };

  const activeIdx = order ? STEPS.findIndex((s) => s.id === order.status) : -1;
  const isLive = realtimeLive || fbLive;

  return (
    <div className="max-w-[980px] mx-auto px-5 sm:px-8 py-12 lg:py-20 space-y-10">
      <div className="pb-8 border-b border-neutral-200 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#1F4FD8]">
            Suivi GPS en temps réel
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold uppercase tracking-tight mt-1">
            Suivi de colis
          </h1>
          <p className="text-sm text-neutral-600 mt-2">
            Saisissez le code de suivi de votre marchandise (ex :{' '}
            <span className="font-mono font-semibold">FAT-CI-50717</span>).
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-3 py-1.5 bg-[#F7F7F7] border border-neutral-200">
          <span className={`h-2 w-2 rounded-full ${isLive ? 'bg-[#10B981]' : 'bg-amber-400'}`} />
          <span>{isLive ? 'Temps réel actif' : 'Connexion...'}</span>
        </span>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Entrez votre code (ex : FAT-CI-50717)"
          className="h-12 font-mono uppercase flex-1"
        />
        <Button type="submit" size="lg" disabled={loading} className="h-12">
          <Search className="h-4 w-4" />
          <span>{loading ? 'Recherche...' : 'Localiser le colis'}</span>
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
            <div className="text-right">
              <span className="block text-lg font-extrabold tabular-nums">
                {formatPrice(order.totalFcfa, currency)}
              </span>
              {order.itemCount && (
                <span className="text-xs text-neutral-500">
                  {order.itemCount} article(s)
                </span>
              )}
            </div>
          </div>

          {/* Admin Validation Status Banner */}
          {order.adminValidated ? (
            <div className="p-4 bg-emerald-50 border border-[#10B981] text-sm flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-[#10B981] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold text-[#065F46]">
                  Colis validé par l’équipe FATSLY — Suivi GPS déverrouillé
                </p>
                <p className="text-xs text-[#047857]">
                  {order.statusNote ||
                    (order.status === 'expediee'
                      ? 'Votre livreur est en route vers votre position.'
                      : order.status === 'livree'
                        ? 'Colis livré avec succès.'
                        : 'Votre marchandise est confirmée et prête pour l’expédition.')}
                </p>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-amber-50 border border-amber-400 text-sm flex items-start gap-3">
              <Clock className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold text-amber-900">
                  En attente de validation par un administrateur FATSLY
                </p>
                <p className="text-xs text-amber-800">
                  Votre commande est bien enregistrée dans la base de données. Dès qu’un admin la valide, le suivi livreur GPS se mettra à jour automatiquement ici sans recharger la page.
                </p>
              </div>
            </div>
          )}

          {/* Stepper */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {STEPS.map((step, i) => {
              const done = i === 0 || (order.adminValidated && i <= activeIdx);
              return (
                <div
                  key={step.id}
                  className={`p-4 border ${
                    done
                      ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white'
                      : 'border-neutral-200 text-neutral-400'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-xs">0{i + 1}</span>
                    {done ? (
                      <Check className="h-4 w-4" />
                    ) : step.id === 'expediee' ? (
                      <Truck className="h-4 w-4" />
                    ) : (
                      <Package className="h-4 w-4" />
                    )}
                  </div>
                  <p className="text-xs font-bold uppercase tracking-wider">{step.label}</p>
                </div>
              );
            })}
          </div>

          {/* Live GPS Map showing client position + courier position once validated */}
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-widest text-neutral-500">
              Carte GPS de livraison en direct
            </p>
            <RadarGpsMap
              mode="tracking"
              locale={locale}
              trackingData={{
                trackingCode: order.trackingCode,
                adminValidated: order.adminValidated,
                status: order.status,
                clientCoords: order.clientCoords,
                courierCoords: order.courierCoords,
                etaMinutes: order.etaMinutes,
                city: order.city,
                commune: order.commune,
              }}
              heightClassName="h-[400px] sm:h-[460px]"
            />
          </div>

          {order.items && order.items.length > 0 && (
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
          )}
        </div>
      )}

      {!order && !error && !loading && (
        <div className="space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-neutral-500">
            Votre position GPS actuelle
          </p>
          <RadarGpsMap mode="showroom" locale={locale} heightClassName="h-[380px] sm:h-[440px]" />
        </div>
      )}
    </div>
  );
}

export default function SuiviPage() {
  return (
    <Suspense
      fallback={<div className="max-w-[980px] mx-auto px-5 py-20 text-sm">Chargement...</div>}
    >
      <SuiviContent />
    </Suspense>
  );
}
