'use client';

import React from 'react';
import Link from 'next/link';
import { useParams, notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { ZODIAC_SIGNS, getSignBySlug } from '@/lib/zodiac-data';
import { useStore } from '@/lib/store-context';
import { ProductCard } from '@/components/ProductCard';

export default function SignDetailPage() {
  const params = useParams<{ slug: string }>();
  const { locale, products } = useStore();
  const sign = getSignBySlug(params.slug);

  if (!sign) {
    notFound();
  }

  const idx = ZODIAC_SIGNS.findIndex((s) => s.slug === sign.slug);
  const prevSign = ZODIAC_SIGNS[(idx - 1 + 12) % 12];
  const nextSign = ZODIAC_SIGNS[(idx + 1) % 12];

  const signProducts = products.filter((p) => p.signSlug === sign.slug);

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-12 lg:py-20">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-8">
        <Link href="/signes" className="hover:text-[#0A0A0A]">
          Les 12 Signes
        </Link>
        <span>/</span>
        <span className="text-[#0A0A0A]">
          {sign.number} · {locale === 'fr' ? sign.nameFr : sign.nameEn}
        </span>
      </div>

      {/* Editorial Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-14 border-b border-neutral-200 items-end">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center gap-4">
            <span className="font-mono text-sm font-bold text-neutral-400 tabular-nums">
              SIGN {sign.number}/12
            </span>
            <span className="text-neutral-300">·</span>
            <span className="text-xs font-bold uppercase tracking-widest text-neutral-600">
              Élément {locale === 'fr' ? sign.elementFr : sign.elementEn}
            </span>
            <span className="text-neutral-300">·</span>
            <span className="text-xs text-neutral-500">
              {locale === 'fr' ? sign.datesFr : sign.datesEn}
            </span>
          </div>

          <h1 className="font-display text-5xl sm:text-7xl font-extrabold uppercase tracking-tight">
            {locale === 'fr' ? sign.nameFr : sign.nameEn}
          </h1>

          <p className="text-lg text-neutral-700 max-w-2xl leading-relaxed">
            {locale === 'fr' ? sign.editorialFr : sign.editorialEn}
          </p>
        </div>

        <div className="lg:col-span-4 flex lg:justify-end">
          <div className="w-36 h-36 border border-neutral-200 flex flex-col items-center justify-center bg-[#F7F7F7]">
            <span
              className="text-6xl leading-none"
              style={{ color: sign.accentColor }}
              aria-hidden="true"
            >
              {sign.symbol}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-500 mt-2">
              {sign.mottoFr}
            </span>
          </div>
        </div>
      </div>

      {/* Sign Pieces */}
      <section className="py-14">
        <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight mb-8">
          Pièces {locale === 'fr' ? sign.nameFr : sign.nameEn} ({signProducts.length})
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {signProducts.map((product) => (
            <ProductCard key={product.id} product={product} priority />
          ))}
        </div>
      </section>

      {/* Sign Navigation Footer */}
      <div className="pt-10 border-t border-neutral-200 flex items-center justify-between">
        <Link
          href={`/signes/${prevSign.slug}`}
          className="flex items-center gap-3 text-sm font-bold uppercase tracking-wider hover:text-[#E10600] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>
            {prevSign.number} · {prevSign.nameFr}
          </span>
        </Link>
        <Link
          href={`/signes/${nextSign.slug}`}
          className="flex items-center gap-3 text-sm font-bold uppercase tracking-wider hover:text-[#E10600] transition-colors"
        >
          <span>
            {nextSign.number} · {nextSign.nameFr}
          </span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
