import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function AProposPage() {
  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-12 lg:py-20 space-y-16">
      <div className="max-w-3xl space-y-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E10600]">
          Maison Streetwear · Abidjan
        </p>
        <h1 className="font-display text-4xl sm:text-6xl font-extrabold uppercase tracking-tight leading-[0.96]">
          Douze signes. Une identité.
        </h1>
        <p className="text-lg text-neutral-600 leading-relaxed pt-2">
          FATSLY est née d’une conviction : le vêtement streetwear africain mérite la même
          rigueur de coupe, de grammage et de narration que les grandes maisons mondiales.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-7 relative aspect-[16/10] bg-[#F5F5F5] overflow-hidden">
          <Image
            src="/assets/products/hero-campaign.jpg"
            alt="FATSLY Collection Zodiaque"
            fill
            sizes="(max-width: 1024px) 100vw, 58vw"
            referrerPolicy="no-referrer"
            className="object-cover object-[center_22%]"
          />
        </div>
        <div className="lg:col-span-5 flex flex-col justify-between py-2 space-y-6">
          <div className="space-y-4 text-sm sm:text-base text-neutral-700 leading-relaxed">
            <p>
              Pour notre collection inaugurale, nous avons choisi un langage universel : les
              douze signes du zodiaque. Chaque pièce est numérotée de 01 à 12 et pensée comme
              un manifeste personnel.
            </p>
            <p>
              Nous sélectionnons exclusivement du coton peigné épais (280g/m² pour les t-shirts,
              440g/m² pour les sweats) avec une coupe oversize étudiée pour offrir présence,
              respirabilité et longévité.
            </p>
          </div>
          <Button asChild size="lg" className="w-fit">
            <Link href="/collection">Explorer la collection</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
