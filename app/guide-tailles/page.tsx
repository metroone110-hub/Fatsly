import React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function GuideTaillesPage() {
  return (
    <div className="max-w-[1000px] mx-auto px-5 sm:px-8 py-12 lg:py-20 space-y-12">
      <div className="pb-6 border-b border-neutral-200">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#1F4FD8]">
          Mensurations officielles
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-extrabold uppercase tracking-tight mt-1">
          Guide des tailles
        </h1>
        <p className="text-sm text-neutral-600 mt-3 max-w-xl">
          Les hauts FATSLY adoptent une coupe oversize structurée (épaules tombantes). Prenez
          votre taille habituelle pour le tombé studio d’origine.
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-extrabold uppercase">
          T-Shirts & Manches Longues Oversize (cm)
        </h2>
        <div className="overflow-x-auto border border-neutral-200">
          <table className="w-full text-left text-sm tabular-nums">
            <thead className="bg-[#F7F7F7] border-b border-neutral-200 text-xs font-bold uppercase">
              <tr>
                <th className="p-4">Taille</th>
                <th className="p-4">Poitrine (1/2)</th>
                <th className="p-4">Longueur dos</th>
                <th className="p-4">Largeur épaules</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              <tr><td className="p-4 font-bold">S</td><td className="p-4">56 cm</td><td className="p-4">70 cm</td><td className="p-4">52 cm</td></tr>
              <tr><td className="p-4 font-bold">M</td><td className="p-4">59 cm</td><td className="p-4">73 cm</td><td className="p-4">55 cm</td></tr>
              <tr><td className="p-4 font-bold">L</td><td className="p-4">62 cm</td><td className="p-4">76 cm</td><td className="p-4">58 cm</td></tr>
              <tr><td className="p-4 font-bold">XL</td><td className="p-4">65 cm</td><td className="p-4">79 cm</td><td className="p-4">61 cm</td></tr>
              <tr><td className="p-4 font-bold">XXL</td><td className="p-4">68 cm</td><td className="p-4">81 cm</td><td className="p-4">64 cm</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-extrabold uppercase">
          Sweats Heavyweight 440g (cm)
        </h2>
        <div className="overflow-x-auto border border-neutral-200">
          <table className="w-full text-left text-sm tabular-nums">
            <thead className="bg-[#F7F7F7] border-b border-neutral-200 text-xs font-bold uppercase">
              <tr>
                <th className="p-4">Taille</th>
                <th className="p-4">Poitrine (1/2)</th>
                <th className="p-4">Longueur</th>
                <th className="p-4">Manche</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              <tr><td className="p-4 font-bold">S</td><td className="p-4">60 cm</td><td className="p-4">68 cm</td><td className="p-4">60 cm</td></tr>
              <tr><td className="p-4 font-bold">M</td><td className="p-4">63 cm</td><td className="p-4">71 cm</td><td className="p-4">62 cm</td></tr>
              <tr><td className="p-4 font-bold">L</td><td className="p-4">66 cm</td><td className="p-4">74 cm</td><td className="p-4">64 cm</td></tr>
              <tr><td className="p-4 font-bold">XL</td><td className="p-4">69 cm</td><td className="p-4">77 cm</td><td className="p-4">66 cm</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <Button asChild variant="outline">
        <Link href="/collection">Retour à la collection</Link>
      </Button>
    </div>
  );
}
