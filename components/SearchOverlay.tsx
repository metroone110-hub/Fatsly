'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '@/lib/store-context';
import { formatPrice, getT } from '@/lib/i18n';
import { ZODIAC_SIGNS } from '@/lib/zodiac-data';

export function SearchOverlay() {
  const { locale, currency, products, isSearchOpen, setSearchOpen } = useStore();
  const t = getT(locale);
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products.slice(0, 6);
    return products
      .filter(
        (p) =>
          p.nameFr.toLowerCase().includes(q) ||
          p.nameEn.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.signSlug && p.signSlug.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [query, products]);

  const matchingSigns = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ZODIAC_SIGNS.slice(0, 4);
    return ZODIAC_SIGNS.filter(
      (s) =>
        s.nameFr.toLowerCase().includes(q) ||
        s.nameEn.toLowerCase().includes(q) ||
        s.number.includes(q)
    ).slice(0, 4);
  }, [query]);

  return (
    <AnimatePresence>
      {isSearchOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSearchOpen(false)}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-neutral-200 shadow-xl"
          >
            <div className="max-w-[1200px] mx-auto px-5 py-6">
              <div className="flex items-center gap-3 border-b border-[#0A0A0A] pb-3">
                <Search className="h-5 w-5 text-neutral-500 shrink-0" />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.nav.searchPlaceholder}
                  className="flex-1 bg-transparent text-base sm:text-lg font-medium text-[#0A0A0A] placeholder:text-neutral-400 focus:outline-none"
                />
                <button
                  onClick={() => setSearchOpen(false)}
                  aria-label="Fermer la recherche"
                  className="p-2 text-neutral-500 hover:text-[#0A0A0A] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pt-6 max-h-[65vh] overflow-y-auto">
                <div className="md:col-span-4 space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-neutral-400">
                    Signes suggérés
                  </p>
                  <div className="space-y-1.5">
                    {matchingSigns.map((s) => (
                      <Link
                        key={s.slug}
                        href={`/signes/${s.slug}`}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center justify-between py-2 border-b border-neutral-100 text-sm font-medium hover:text-[#E10600] transition-colors"
                      >
                        <span>
                          <span className="font-mono text-xs text-neutral-400 mr-2 tabular-nums">
                            {s.number}
                          </span>
                          {locale === 'fr' ? s.nameFr : s.nameEn}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="md:col-span-8 space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-neutral-400">
                    Produits ({results.length})
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {results.map((product) => (
                      <Link
                        key={product.id}
                        href={`/produit/${product.slug}`}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center justify-between p-3 border border-neutral-200 hover:border-[#0A0A0A] transition-colors"
                      >
                        <div className="min-w-0 pr-3">
                          <p className="text-sm font-semibold text-[#0A0A0A] truncate">
                            {locale === 'fr' ? product.nameFr : product.nameEn}
                          </p>
                          <p className="text-xs text-neutral-500 mt-0.5">
                            {product.available ? 'Disponible' : 'Indisponible'}
                          </p>
                        </div>
                        <span className="text-xs font-bold tabular-nums shrink-0">
                          {formatPrice(product.priceFcfa, currency)}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
