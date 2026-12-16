import React from 'react';

export default function CgvPage() {
  return (
    <div className="max-w-[900px] mx-auto px-5 sm:px-8 py-12 lg:py-20 space-y-8">
      <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight border-b border-neutral-200 pb-6">
        Conditions générales de vente
      </h1>
      <div className="space-y-6 text-sm text-neutral-700 leading-relaxed">
        <p>
          <strong>1. Objet :</strong> Les présentes conditions régissent les ventes de vêtements
          et accessoires FATSLY effectuées via le site officiel.
        </p>
        <p>
          <strong>2. Prix & Devises :</strong> Les prix sont affichés en Francs CFA (FCFA)
          toutes taxes comprises, avec conversion indicative en EUR et USD.
        </p>
        <p>
          <strong>3. Paiement :</strong> Le règlement s’effectue par Mobile Money (Wave,
          Orange Money, MTN, Moov), carte bancaire (Stripe) ou en espèces/Wave à la livraison à
          Abidjan.
        </p>
        <p>
          <strong>4. Rétractation & Échanges :</strong> Tout article non porté avec étiquette
          peut être échangé ou remboursé sous 14 jours suivant réception.
        </p>
      </div>
    </div>
  );
}
