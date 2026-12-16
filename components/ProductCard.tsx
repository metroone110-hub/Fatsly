'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Bell, Heart, ShoppingBag } from 'lucide-react';
import { Product } from '@/lib/types';
import { useStore } from '@/lib/store-context';
import { formatPrice, getT } from '@/lib/i18n';
import { ProductVisual } from './ProductVisual';
import { RestockModal } from './RestockModal';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

export function ProductCard({
  product,
  priority = false,
}: {
  product: Product;
  priority?: boolean;
}) {
  const { locale, currency, favorites, toggleFavorite, addToCart } = useStore();
  const t = getT(locale);
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);

  const isFav = favorites.includes(product.id);
  const availableSizes = Object.entries(product.sizeStock)
    .filter(([, qty]) => qty > 0)
    .map(([size]) => size);

  const activeColor = product.colors[selectedColorIdx] || product.colors[0];

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!product.available || availableSizes.length === 0) return;
    addToCart({
      productId: product.id,
      slug: product.slug,
      nameFr: product.nameFr,
      nameEn: product.nameEn,
      priceFcfa: product.priceFcfa,
      size: availableSizes[0],
      color: activeColor?.nameFr || 'Noir',
      quantity: 1,
      image: product.images[selectedColorIdx] || product.images[0],
      category: product.category,
      signNumber: product.signNumber,
      accentColor: product.accentColor,
    });
    toast.success(`${locale === 'fr' ? product.nameFr : product.nameEn} ajouté au panier`);
  };

  return (
    <>
      <article className="group flex flex-col bg-white transition-transform duration-200 hover:-translate-y-0.5">
        {/* Visual Container */}
        <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#F7F7F7]">
          <Link href={`/produit/${product.slug}`} className="block w-full h-full">
            <ProductVisual
              product={product}
              colorHex={activeColor?.hex}
              imageIndex={selectedColorIdx}
              priority={priority}
            />
          </Link>

          {/* Top-left single subtle editorial status mark */}
          {!product.available ? (
            <span className="absolute top-3 left-3 bg-[#0A0A0A] text-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest">
              {t.product.unavailable}
            </span>
          ) : product.isTestItem ? (
            <span className="absolute top-3 left-3 bg-[#1F4FD8] text-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest">
              {t.product.available}
            </span>
          ) : null}

          {/* Top-right favorite button */}
          <button
            onClick={() => toggleFavorite(product.id)}
            aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            className="absolute top-3 right-3 h-9 w-9 bg-white/90 hover:bg-white text-[#0A0A0A] flex items-center justify-center transition-colors cursor-pointer"
          >
            <Heart
              className={cn('h-4 w-4', isFav && 'fill-[#E10600] text-[#E10600]')}
              strokeWidth={1.75}
            />
          </button>
        </div>

        {/* Clean Unboxed Metadata */}
        <div className="pt-3.5 flex-1 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium uppercase tracking-widest text-neutral-500">
                {product.signNumber ? `${product.signNumber} · ` : ''}
                {product.category.replace('-', ' ')}
                {product.modelUrl ? ' · 3D 360°' : ''}
              </p>

              {/* Interactive color dots when multiple colors exist */}
              {product.colors.length > 1 && (
                <div className="flex items-center gap-1.5">
                  {product.colors.slice(0, 6).map((c, idx) => (
                    <button
                      key={c.nameFr}
                      type="button"
                      onClick={() => setSelectedColorIdx(idx)}
                      aria-label={c.nameFr}
                      className={cn(
                        'w-3 h-3 rounded-full border transition-transform cursor-pointer',
                        selectedColorIdx === idx
                          ? 'border-[#0A0A0A] scale-125'
                          : 'border-neutral-300'
                      )}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-baseline justify-between gap-2 mt-1">
              <Link
                href={`/produit/${product.slug}`}
                className="text-[15px] font-semibold text-[#0A0A0A] hover:underline truncate"
              >
                {locale === 'fr' ? product.nameFr : product.nameEn}
              </Link>
              <span className="text-[15px] font-bold text-[#0A0A0A] tabular-nums shrink-0">
                {formatPrice(product.priceFcfa, currency)}
              </span>
            </div>
          </div>

          {/* Action button strictly obeying §9 Availability rule */}
          {product.available ? (
            <button
              onClick={handleQuickAdd}
              className="w-full h-10 bg-[#0A0A0A] text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-[#222222] transition-colors cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>{t.product.addToCart}</span>
            </button>
          ) : (
            <div className="grid grid-cols-1 gap-1.5">
              <button
                disabled
                className="w-full h-9 bg-neutral-200 text-neutral-500 text-[11px] font-bold uppercase tracking-wider cursor-not-allowed"
              >
                {t.product.addToCart}
              </button>
              <button
                onClick={() => setNotifyOpen(true)}
                className="w-full h-9 border border-[#0A0A0A] bg-white text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Bell className="h-3.5 w-3.5" />
                <span>{t.product.notifyMe}</span>
              </button>
            </div>
          )}
        </div>
      </article>

      <RestockModal
        product={product}
        open={notifyOpen}
        onOpenChange={setNotifyOpen}
      />
    </>
  );
}
