import React from 'react';

export default function ConfidentialitePage() {
  return (
    <div className="max-w-[900px] mx-auto px-5 sm:px-8 py-12 lg:py-20 space-y-8">
      <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight border-b border-neutral-200 pb-6">
        Politique de confidentialité
      </h1>
      <div className="space-y-6 text-sm text-neutral-700 leading-relaxed">
        <p>
          <strong>Données collectées :</strong> FATSLY collecte uniquement les informations
          nécessaires au traitement de vos commandes, à la livraison, aux alertes de réassort
          et à la gestion de votre compte client.
        </p>
        <p>
          <strong>Sécurité :</strong> Aucune donnée bancaire n’est stockée sur nos serveurs. Les
          transactions sont traitées directement par Stripe et les opérateurs Mobile Money
          certifiés (CinetPay / PayDunya).
        </p>
        <p>
          <strong>Vos droits :</strong> Vous pouvez modifier ou supprimer définitivement votre
          compte et vos données personnelles depuis votre espace « Compte » à tout moment.
        </p>
      </div>
    </div>
  );
}
