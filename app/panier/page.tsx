'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useStore } from '@/lib/store-context';
import { formatPrice, getT } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function PanierPage() {
  const {
    locale,
    currency,
    cart,
    updateQuantity,
    removeFromCart,
    promoCode,
    promoDiscountPercent,
    applyPromoCode,
  } = useStore();
  const t = getT(locale);
  const [promoInputState, setPromoInput] = useState<string | null>(null);
  const [promoMsg, setPromoMsg] = useState('');
  const promoInput = promoInputState ?? promoCode;

  const subtotal = cart.reduce((sum, i) => sum + i.priceFcfa * i.quantity, 0);
  const discount = Math.round((subtotal * promoDiscountPercent) / 100);
  const afterDiscount = Math.max(0, subtotal - discount);
  const shipping = afterDiscount === 0 || afterDiscount >= 50000 ? 0 : 2000;
  const total = afterDiscount + shipping;

  const handlePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await applyPromoCode(promoInput);
    setPromoMsg(res.message);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-12 lg:py-20">
      <div className="pb-8 border-b border-neutral-200 mb-10">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">
          Récapitulatif
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-extrabold uppercase tracking-tight mt-1">
          {t.cart.title}
        </h1>
      </div>

      {cart.length === 0 ? (
        <div className="border border-neutral-200 py-24 text-center space-y-4">
          <ShoppingBag className="h-10 w-10 text-neutral-300 mx-auto" strokeWidth={1.25} />
          <p className="text-sm text-neutral-600">{t.cart.empty}</p>
          <Button asChild>
            <Link href="/collection">{t.cart.continueShopping}</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-8 divide-y divide-neutral-200 border-t border-b border-neutral-200">
            {cart.map((item) => (
              <div
                key={`${item.productId}-${item.size}-${item.color}`}
                className="py-6 flex gap-5 items-center"
              >
                {item.image ? (
                  <Link
                    href={`/produit/${item.slug}`}
                    className="relative w-24 h-28 bg-[#F7F7F7] border border-neutral-200 shrink-0 overflow-hidden"
                  >
                    <Image
                      src={item.image}
                      alt={locale === 'fr' ? item.nameFr : item.nameEn}
                      fill
                      sizes="96px"
                      referrerPolicy="no-referrer"
                      className="object-contain p-1.5"
                    />
                  </Link>
                ) : (
                  <div className="w-24 h-28 bg-[#111113] text-white shrink-0 flex flex-col items-center justify-center">
                    <span className="font-display text-xl font-extrabold">
                      {item.signNumber || '00'}
                    </span>
                    <span className="text-[10px] uppercase tracking-widest text-neutral-400">
                      {item.category}
                    </span>
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <Link
                    href={`/produit/${item.slug}`}
                    className="text-base font-bold text-[#0A0A0A] hover:underline"
                  >
                    {locale === 'fr' ? item.nameFr : item.nameEn}
                  </Link>
                  <p className="text-xs text-neutral-500 mt-1">
                    Taille : {item.size} · Couleur : {item.color}
                  </p>
                  <div className="flex items-center gap-4 mt-4">
                    <div className="inline-flex items-center border border-neutral-300">
                      <button
                        onClick={() => updateQuantity(item.productId, item.size, item.color, -1)}
                        aria-label="Moins"
                        className="h-8 w-8 flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-9 text-center text-xs font-bold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => updateQuantity(item.productId, item.size, item.color, 1)}
                        aria-label="Plus"
                        className="h-8 w-8 flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <button
                      onClick={() => removeFromCart(item.productId, item.size, item.color)}
                      className="text-xs text-neutral-500 hover:text-[#E10600] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Supprimer</span>
                    </button>
                  </div>
                </div>

                <div className="text-right font-bold text-base tabular-nums">
                  {formatPrice(item.priceFcfa * item.quantity, currency)}
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4 border border-neutral-200 p-6 space-y-5 h-fit bg-[#F7F7F7]">
            <h2 className="font-display text-lg font-extrabold uppercase">Total Commande</h2>

            <form onSubmit={handlePromo} className="flex gap-2">
              <Input
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder={t.cart.promoPlaceholder}
                className="bg-white uppercase text-xs"
              />
              <Button type="submit" variant="outline" size="sm" className="h-11">
                {t.cart.apply}
              </Button>
            </form>
            {promoMsg && <p className="text-xs font-semibold text-[#1F4FD8]">{promoMsg}</p>}

            <div className="space-y-2 text-sm pt-2">
              <div className="flex justify-between">
                <span className="text-neutral-600">{t.cart.subtotal}</span>
                <span className="tabular-nums font-medium">{formatPrice(subtotal, currency)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-[#E10600]">
                  <span>Remise {promoCode}</span>
                  <span className="tabular-nums">-{formatPrice(discount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-neutral-600">{t.cart.shipping}</span>
                <span className="tabular-nums font-medium">
                  {shipping === 0 ? 'Offerte' : formatPrice(shipping, currency)}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold pt-3 border-t border-neutral-300">
                <span>{t.cart.total}</span>
                <span className="tabular-nums">{formatPrice(total, currency)}</span>
              </div>
            </div>

            <Button asChild size="lg" className="w-full justify-between">
              <Link href="/checkout">
                <span>{t.cart.checkout}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
