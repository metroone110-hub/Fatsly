import React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="max-w-[760px] mx-auto px-5 py-28 text-center space-y-6">
      <p className="font-mono text-xs font-bold uppercase tracking-[0.25em] text-[#E10600]">
        Erreur 404
      </p>
      <h1 className="font-display text-5xl sm:text-7xl font-extrabold uppercase tracking-tight">
        Signe introuvable.
      </h1>
      <p className="text-sm sm:text-base text-neutral-600 max-w-md mx-auto">
        La page demandée n’existe pas ou a été déplacée. Revenez à la collection pour explorer
        les 12 signes FATSLY.
      </p>
      <div className="pt-2 flex justify-center gap-3">
        <Button asChild size="lg">
          <Link href="/">Accueil</Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/collection">Collection</Link>
        </Button>
      </div>
    </div>
  );
}
