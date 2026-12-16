'use client';

import React from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

export function FatslyMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'relative inline-block w-7 h-7 sm:w-8 sm:h-8 shrink-0 overflow-hidden rounded-xs border border-neutral-800 bg-[#0A0A0A]',
        className
      )}
    >
      <Image
        src="/assets/aistudio/IMG_3140_d965a6b5.png"
        alt="FATSLY F"
        fill
        sizes="32px"
        referrerPolicy="no-referrer"
        className="object-cover"
      />
    </span>
  );
}

export function FatslyLogo({
  className,
  inverted = false,
}: {
  className?: string;
  inverted?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none',
        inverted ? 'text-white' : 'text-[#0A0A0A]',
        className
      )}
    >
      <FatslyMark />
      <span className="font-display text-lg font-extrabold tracking-tight uppercase leading-none">
        FATSLY
      </span>
    </span>
  );
}
