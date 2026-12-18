'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Minus, Plus, ShoppingBag, Trash2, X, ArrowRight } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '@/lib/store-context';
import { formatPrice, getT } from '@/lib/i18n';
import { Button } from './ui/button';
import { Input } from './ui/input';

export function CartDrawer() {
  const {
    locale,
    currency,
    cart,
    isCartOpen,
    setCartOpen,
    updateQuantity,
    removeFromCart,
    promoCode,
    promoDiscountPercent,
    applyPromoCode,
  } = useStore();

  const t = getT(locale);
  const [promoInputState, setPromoInput] = useState<string | null>(null);
  const [promoMsg, setPromoMsg] = useState<string | null>(null);
  const promoInput = promoInputState ?? promoCode;

  const subtotal = cart.reduce((sum, item) => sum + item.priceFcfa * item.quantity, 0);
  const discount = Math.round((subtotal * promoDiscountPercent) / 100);
  const afterDiscount = Math.max(0, subtotal - discount);
  const freeShippingThreshold = 50000;
  const shipping = afterDiscount === 0 || afterDiscount >= freeShippingThreshold ? 0 : 2000;
  const total = afterDiscount + shipping;
  const progressPct = Math.min(100, Math.round((afterDiscount / freeShippingThreshold) * 100));

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await applyPromoCode(promoInput);
    setPromoMsg(res.message);
  };

  return (
    <AnimatePresence>
      {isCartOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCartOpen(false)}
            className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            aria-label={t.cart.title}
            className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-md bg-white border-l border-neutral-200 flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-neutral-200">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-5 w-5" />
                <h2 className="font-display text-lg font-extrabold uppercase tracking-tight">
                  {t.cart.title} ({cart.reduce((s, i) => s + i.quantity, 0)})
                </h2>
              </div>
              <button
                onClick={() => setCartOpen(false)}
                aria-label="Fermer le panier"
                className="p-2 text-neutral-500 hover:text-[#0A0A0A] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Free shipping progress */}
            <div className="px-6 py-3 bg-[#F7F7F7] border-b border-neutral-200">
              <div className="flex justify-between text-xs font-medium text-neutral-700 mb-1.5">
                <span>{t.cart.freeShipping}</span>
                <span className="tabular-nums font-semibold">{progressPct}%</span>
              </div>
              <div className="h-1 w-full bg-neutral-200 overflow-hidden">
                <div
                  className="h-full bg-[#0A0A0A] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Items */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-16">
                  <ShoppingBag className="h-10 w-10 text-neutral-300 mb-3" strokeWidth={1.25} />
                  <p className="text-sm font-medium text-neutral-600 mb-6">{t.cart.empty}</p>
                  <Button asChild variant="outline" onClick={() => setCartOpen(false)}>
                    <Link href="/collection">{t.cart.continueShopping}</Link>
                  </Button>
                </div>
              ) : (
                cart.map((item) => (
                  <div
                    key={`${item.productId}-${item.size}-${item.color}`}
                    className="flex gap-4 pb-5 border-b border-neutral-100"
                  >
                    {item.image ? (
                      <Link
                        href={`/produit/${item.slug}`}
                        onClick={() => setCartOpen(false)}
                        className="relative w-20 h-24 bg-[#F7F7F7] border border-neutral-200 shrink-0 overflow-hidden"
                      >
                        <Image
                          src={item.image}
                          alt={locale === 'fr' ? item.nameFr : item.nameEn}
                          fill
                          sizes="80px"
                          referrerPolicy="no-referrer"
                          className="object-contain p-1.5"
                        />
                      </Link>
                    ) : (
                      <div className="w-20 h-24 bg-[#111113] text-white shrink-0 flex flex-col items-center justify-center p-2">
                        <span className="font-display text-lg font-extrabold">
                          {item.signNumber || '00'}
                        </span>
                        <span className="text-[9px] uppercase tracking-widest text-neutral-400">
                          {item.category}
                        </span>
                      </div>
                    )}

                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={`/produit/${item.slug}`}
                            onClick={() => setCartOpen(false)}
                            className="text-sm font-bold text-[#0A0A0A] hover:underline truncate"
                          >
                            {locale === 'fr' ? item.nameFr : item.nameEn}
                          </Link>
                          <button
                            onClick={() => removeFromCart(item.productId, item.size, item.color)}
                            aria-label="Supprimer"
                            className="text-neutral-400 hover:text-[#E10600] p-0.5 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <p className="text-xs text-neutral-500 mt-0.5">
                          {item.size} · {item.color}
                        </p>
                      </div>

                      <div className="flex items-center justify-between mt-3">
                        <div className="inline-flex items-center border border-neutral-300">
                          <button
                            onClick={() =>
                              updateQuantity(item.productId, item.size, item.color, -1)
                            }
                            aria-label="Diminuer la quantité"
                            className="h-7 w-7 flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-8 text-center text-xs font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() =>
                              updateQuantity(item.productId, item.size, item.color, 1)
                            }
                            aria-label="Augmenter la quantité"
                            className="h-7 w-7 flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <span className="text-sm font-bold tabular-nums">
                          {formatPrice(item.priceFcfa * item.quantity, currency)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer Summary */}
            {cart.length > 0 && (
              <div className="border-t border-neutral-200 px-6 py-5 bg-white space-y-4">
                <form onSubmit={handleApplyPromo} className="flex gap-2">
                  <Input
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder={t.cart.promoPlaceholder}
                    className="h-10 text-xs uppercase"
                  />
                  <Button type="submit" variant="subtle" size="sm" className="h-10 px-4">
                    {t.cart.apply}
                  </Button>
                </form>
                {promoMsg && (
                  <p className="text-xs font-medium text-[#1F4FD8]">{promoMsg}</p>
                )}

                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-neutral-600">
                    <span>{t.cart.subtotal}</span>
                    <span className="tabular-nums">{formatPrice(subtotal, currency)}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-[#E10600]">
                      <span>Code {promoCode} (-{promoDiscountPercent}%)</span>
                      <span className="tabular-nums">-{formatPrice(discount, currency)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-neutral-600">
                    <span>{t.cart.shipping}</span>
                    <span className="tabular-nums">
                      {shipping === 0 ? 'Offerte' : formatPrice(shipping, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold text-base pt-2 border-t border-neutral-200">
                    <span>{t.cart.total}</span>
                    <span className="tabular-nums">{formatPrice(total, currency)}</span>
                  </div>
                </div>

                <Button
                  asChild
                  size="lg"
                  className="w-full justify-between"
                  onClick={() => setCartOpen(false)}
                >
                  <Link href="/checkout">
                    <span>{t.cart.checkout}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
