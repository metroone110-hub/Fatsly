'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ZODIAC_SIGNS } from '@/lib/zodiac-data';
import { useStore } from '@/lib/store-context';

export default function SignesIndexPage() {
  const { locale } = useStore();

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-12 lg:py-20">
      <div className="max-w-2xl pb-10 border-b border-neutral-200 mb-12">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E10600]">
          Collection 01—12
        </p>
        <h1 className="font-display text-4xl sm:text-6xl font-extrabold uppercase tracking-tight mt-2">
          Les 12 Signes
        </h1>
        <p className="text-base text-neutral-600 mt-4 leading-relaxed">
          Un modèle signature par signe astrologique. Chaque pièce porte son numéro
          d’ordre, son emblème typographique et les codes graphiques FATSLY.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {ZODIAC_SIGNS.map((sign) => (
          <Link
            key={sign.slug}
            href={`/signes/${sign.slug}`}
            className="group border border-neutral-200 hover:border-[#0A0A0A] p-6 flex flex-col justify-between min-h-[260px] bg-white transition-all duration-200 hover:-translate-y-1"
          >
            <div className="flex items-start justify-between">
              <span className="font-mono text-xs font-bold text-neutral-400 tabular-nums">
                {sign.number}
              </span>
              <span
                className="text-4xl leading-none"
                style={{ color: sign.accentColor }}
                aria-hidden="true"
              >
                {sign.symbol}
              </span>
            </div>

            <div className="my-6">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight">
                {locale === 'fr' ? sign.nameFr : sign.nameEn}
              </h2>
              <p className="text-xs text-neutral-500 mt-1">
                {locale === 'fr' ? sign.datesFr : sign.datesEn}
              </p>
              <p className="text-xs text-neutral-600 mt-3 line-clamp-2">
                {locale === 'fr' ? sign.mottoFr : sign.mottoEn}
              </p>
            </div>

            <div className="pt-4 border-t border-neutral-100 flex items-center justify-between text-xs font-bold uppercase tracking-wider">
              <span>{locale === 'fr' ? sign.elementFr : sign.elementEn}</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
