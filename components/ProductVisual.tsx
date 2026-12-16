'use client';

import React from 'react';
import Image from 'next/image';
import { Compass, Globe, ShoppingBag } from 'lucide-react';
import { Product } from '@/lib/types';
import { getSignBySlug } from '@/lib/zodiac-data';
import { cn } from '@/lib/utils';

interface ProductVisualProps {
  product: Product;
  colorHex?: string;
  imageIndex?: number;
  className?: string;
  priority?: boolean;
  zoomOnHover?: boolean;
}

export function ProductVisual({
  product,
  colorHex,
  imageIndex = 0,
  className,
  priority = false,
  zoomOnHover = true,
}: ProductVisualProps) {
  const sign = getSignBySlug(product.signSlug);
  const activeHex = colorHex || product.colors[0]?.hex || '#0A0A0A';
  const isLightGarment =
    activeHex.toUpperCase() === '#FFFFFF' ||
    activeHex.toUpperCase() === '#EAE0D0' ||
    activeHex.toUpperCase() === '#F2EDE4' ||
    activeHex.toUpperCase() === '#F5F5F3' ||
    activeHex.toUpperCase() === '#D4D4D4';

  const activeImage =
    product.images && product.images.length > 0
      ? product.images[imageIndex] || product.images[0]
      : null;

  return (
    <div
      className={cn(
        'relative w-full h-full overflow-hidden bg-white select-none',
        !product.available && 'grayscale-[35%] opacity-90',
        className
      )}
    >
      {activeImage ? (
        <div className="relative w-full h-full p-4 sm:p-6 bg-[#F7F7F7]">
          <div className="relative w-full h-full">
            <Image
              src={activeImage}
              alt={product.nameFr}
              fill
              priority={priority}
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              referrerPolicy="no-referrer"
              className={cn(
                'object-contain object-center transition-transform duration-500 ease-out mix-blend-multiply',
                zoomOnHover && 'group-hover:scale-[1.05]'
              )}
            />
          </div>
        </div>
      ) : (
        /* Studio architectural garment card for signs/categories without dedicated photo */
        <div
          className={cn(
            'relative w-full h-full flex flex-col justify-between p-5 sm:p-6 transition-transform duration-500 ease-out',
            zoomOnHover && 'group-hover:scale-[1.03]'
          )}
          style={{
            backgroundColor: isLightGarment ? '#F5F5F4' : '#111113',
            color: isLightGarment ? '#0A0A0A' : '#FFFFFF',
          }}
        >
          {/* Top bar: Category + Sign Number */}
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 opacity-70" strokeWidth={1.5} />
              <span className="font-mono text-[11px] tracking-widest uppercase opacity-70">
                {product.category.replace('-', ' ')}
              </span>
            </div>
            <span className="font-display text-2xl font-extrabold tracking-tighter tabular-nums opacity-90">
              {product.signNumber || '00'}
            </span>
          </div>

          {/* Center Garment Graphic Crest matching FATSLY aesthetic */}
          <div className="my-auto flex flex-col items-center justify-center text-center py-4">
            <div className="flex flex-col items-center gap-1.5 mb-3">
              <span className="relative inline-block w-6 h-6 overflow-hidden rounded-xs border border-neutral-800 bg-[#0A0A0A]">
                <Image
                  src="/assets/aistudio/IMG_3140_d965a6b5.png"
                  alt="FATSLY"
                  fill
                  sizes="24px"
                  referrerPolicy="no-referrer"
                  className="object-cover"
                />
              </span>
              <span className="font-display text-sm font-extrabold tracking-widest uppercase">
                FATSLY
              </span>
              <span
                className="text-xs font-bold uppercase tracking-[0.2em]"
                style={{ color: product.accentColor || '#E10600' }}
              >
                {sign ? sign.nameFr : 'STUDIO EDITION'}
              </span>
            </div>

            <div className="relative flex items-center justify-center w-24 h-24 border border-current/15 rounded-xs">
              {sign ? (
                <span className="font-serif text-5xl leading-none" aria-hidden="true">
                  {sign.symbol}
                </span>
              ) : (
                <ShoppingBag className="h-9 w-9 opacity-80" strokeWidth={1.5} />
              )}
              <Compass
                className="absolute -bottom-2 -right-2 h-4 w-4"
                style={{ color: product.accentColor || '#E10600' }}
              />
            </div>
          </div>

          {/* Bottom twin stripe & woven patch */}
          <div className="flex items-end justify-between pt-3 border-t border-current/10">
            <div className="flex flex-col gap-1">
              <span className="block h-[2px] w-10 bg-current opacity-80" />
              <span className="block h-[2px] w-7 bg-current opacity-50" />
            </div>
            <span
              className={cn(
                'px-2 py-1 text-[9px] font-bold tracking-widest uppercase',
                isLightGarment
                  ? 'bg-[#0A0A0A] text-white'
                  : 'bg-white text-[#0A0A0A]'
              )}
            >
              FATSLY · EST. 2024
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
