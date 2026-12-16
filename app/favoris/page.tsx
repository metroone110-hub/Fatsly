'use client';

import React from 'react';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { useStore } from '@/lib/store-context';
import { ProductCard } from '@/components/ProductCard';
import { Button } from '@/components/ui/button';

export default function FavorisPage() {
  const { products, favorites } = useStore();
  const favProducts = products.filter((p) => favorites.includes(p.id));

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-12 lg:py-20">
      <div className="pb-8 border-b border-neutral-200 mb-10">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E10600]">
          Sélection personnelle
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-extrabold uppercase tracking-tight mt-1">
          Mes Favoris ({favProducts.length})
        </h1>
      </div>

      {favProducts.length === 0 ? (
        <div className="border border-neutral-200 py-24 text-center space-y-4">
          <Heart className="h-10 w-10 text-neutral-300 mx-auto" strokeWidth={1.25} />
          <p className="text-sm text-neutral-600">
            Vous n’avez enregistré aucune pièce pour le moment.
          </p>
          <Button asChild variant="outline">
            <Link href="/collection">Explorer la collection</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {favProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
