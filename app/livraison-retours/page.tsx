import React from 'react';

export default function LivraisonRetoursPage() {
  return (
    <div className="max-w-[900px] mx-auto px-5 sm:px-8 py-12 lg:py-20 space-y-10">
      <div className="pb-6 border-b border-neutral-200">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E10600]">
          Logistique & Garantie
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-extrabold uppercase tracking-tight mt-1">
          Livraison & Retours
        </h1>
      </div>

      <div className="space-y-8 text-sm sm:text-base text-neutral-700 leading-relaxed">
        <section className="space-y-2">
          <h2 className="font-display text-lg font-extrabold uppercase text-[#0A0A0A]">
            Abidjan (24h — 48h)
          </h2>
          <p>
            Livraison par coursier dédié dans toutes les communes d’Abidjan (Cocody, Plateau,
            Marcory, Koumassi, Treichville, Yopougon, Abobo, Bingerville). Tarif fixe : 2 000
            FCFA — Offerte dès 50 000 FCFA d’achat.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-extrabold uppercase text-[#0A0A0A]">
            Intérieur de la Côte d’Ivoire (48h — 72h)
          </h2>
          <p>
            Expédition via nos partenaires transport vers Yamoussoukro, Bouaké, San-Pédro,
            Korhogo, Daloa et Man. Tarif : 4 000 FCFA (offerte dès 50 000 FCFA).
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-extrabold uppercase text-[#0A0A0A]">
            International (3 — 5 jours ouvrés)
          </h2>
          <p>
            Expédition suivie DHL Express vers l’Afrique de l’Ouest, l’Europe et l’Amérique du
            Nord. Tarif forfaitaire : 12 000 FCFA (~18 €).
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-extrabold uppercase text-[#0A0A0A]">
            Échanges & Retours (14 jours)
          </h2>
          <p>
            Vous disposez de 14 jours après réception pour échanger une taille ou demander un
            retour. La pièce doit être non portée, non lavée et munie de ses étiquettes d’origine.
          </p>
        </section>
      </div>
    </div>
  );
}
