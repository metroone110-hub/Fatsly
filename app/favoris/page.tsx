'use client';

import React from 'react';
import Link from 'next/link';
import { Heart, ShieldCheck } from 'lucide-react';
import { useStore } from '@/lib/store-context';
import { ProductCard } from '@/components/ProductCard';
import { Button } from '@/components/ui/button';

export default function FavorisPage() {
  const { products, favorites, user, favoritesSynced } = useStore();
  const favProducts = products.filter((p) => favorites.includes(p.id));

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-12 lg:py-20">
      <div className="pb-8 border-b border-neutral-200 mb-10 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E10600]">
            {user ? `Sélection privée · ${user.email}` : 'Sélection personnelle'}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold uppercase tracking-tight mt-1">
            Mes Favoris ({favProducts.length})
          </h1>
        </div>

        {user ? (
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#10B981]">
            <ShieldCheck className="h-4 w-4" />
            <span>
              {favoritesSynced
                ? 'Synchronisé en temps réel sur votre compte'
                : 'Synchronisation du compte...'}
            </span>
          </p>
        ) : (
          <Button asChild variant="outline" size="sm">
            <Link href="/connexion">Connecter mon compte Gmail / Email</Link>
          </Button>
        )}
      </div>

      {!user && (
        <div className="mb-8 p-4 bg-[#F7F7F7] border border-neutral-200 text-xs text-neutral-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <span>
            Connectez-vous avec Google ou votre adresse e-mail pour que vos favoris soient
            privés et synchronisés en temps réel sur tous vos appareils.
          </span>
          <Link href="/connexion" className="font-bold uppercase tracking-wider underline shrink-0">
            Se connecter
          </Link>
        </div>
      )}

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
