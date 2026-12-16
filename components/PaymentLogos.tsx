'use client';

import React from 'react';
import Image from 'next/image';
import { Banknote, CreditCard } from 'lucide-react';
import { cn } from '@/lib/utils';

type MobileProviderId = 'orange' | 'mtn' | 'moov' | 'wave';

const POSITION_CLASSES: Record<MobileProviderId, string> = {
  orange: 'top-0 left-0',
  mtn: 'top-0 right-0',
  moov: 'bottom-0 left-0',
  wave: 'bottom-0 right-0',
};

const PROVIDER_LABELS: Record<MobileProviderId, string> = {
  orange: 'Orange Money',
  mtn: 'MTN MoMo',
  moov: 'Moov Money',
  wave: 'Wave',
};

export function MobileMoneyBadge({
  provider,
  size = 'md',
  showLabel = true,
  className,
}: {
  provider: MobileProviderId;
  size?: 'sm' | 'md';
  showLabel?: boolean;
  className?: string;
}) {
  const boxSize = size === 'sm' ? 'w-6 h-6' : 'w-8 h-8';

  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <span
        className={cn(
          'relative inline-block overflow-hidden rounded-xs bg-white shrink-0',
          boxSize
        )}
      >
        <Image
          src="/assets/aistudio/IMG_2161_094f5226.jpeg"
          alt={PROVIDER_LABELS[provider]}
          width={128}
          height={128}
          referrerPolicy="no-referrer"
          className={cn(
            'absolute w-[206%] h-[206%] max-w-none object-cover pointer-events-none',
            POSITION_CLASSES[provider]
          )}
        />
      </span>
      {showLabel && (
        <span className="text-xs font-semibold whitespace-nowrap">
          {PROVIDER_LABELS[provider]}
        </span>
      )}
    </span>
  );
}

export function FooterPaymentStrip() {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <span className="uppercase tracking-widest text-[10px] text-neutral-500 mr-1">
        Paiements acceptés :
      </span>
      {(['wave', 'orange', 'mtn', 'moov'] as MobileProviderId[]).map((prov) => (
        <span
          key={prov}
          className="inline-flex items-center gap-2 px-2.5 py-1 border border-neutral-800 bg-neutral-950 text-neutral-200 rounded-xs"
        >
          <MobileMoneyBadge provider={prov} size="sm" />
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-neutral-800 bg-neutral-950 text-neutral-200 text-[11px] font-semibold rounded-xs">
        <CreditCard className="h-3.5 w-3.5 text-neutral-300" />
        <span>Visa / Mastercard</span>
      </span>
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-neutral-800 bg-neutral-950 text-neutral-200 text-[11px] font-semibold rounded-xs">
        <Banknote className="h-3.5 w-3.5 text-neutral-300" />
        <span>Paiement à la livraison</span>
      </span>
    </div>
  );
}
