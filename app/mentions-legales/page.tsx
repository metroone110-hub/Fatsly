import React from 'react';

export default function MentionsLegalesPage() {
  return (
    <div className="max-w-[900px] mx-auto px-5 sm:px-8 py-12 lg:py-20 space-y-8">
      <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight border-b border-neutral-200 pb-6">
        Mentions légales
      </h1>
      <div className="space-y-6 text-sm text-neutral-700 leading-relaxed">
        <p>
          <strong>Éditeur :</strong> FATSLY Streetwear Studio — Abidjan, Côte d’Ivoire.
        </p>
        <p>
          <strong>Contact :</strong> contact@fatsly.ci
        </p>
        <p>
          <strong>Hébergement :</strong> Vercel Inc., 440 N Barranca Ave #4133, Covina, CA
          91723, USA.
        </p>
        <p>
          <strong>Propriété intellectuelle :</strong> L’ensemble des marques, logos FATSLY,
          visuels de la collection Zodiaque et textes présents sur ce site sont la propriété
          exclusive de FATSLY.
        </p>
      </div>
    </div>
  );
}
