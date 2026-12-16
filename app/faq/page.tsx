import React from 'react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

const FAQS = [
  {
    q: 'Pourquoi les vêtements affichent-ils « Indisponible » actuellement ?',
    a: 'La première production officielle de la collection Zodiaque est en cours de finalisation. Cliquez sur « Me prévenir quand disponible » sur votre signe pour recevoir une alerte prioritaire dès l’ouverture du stock. Les accessoires test sont disponibles immédiatement.',
  },
  {
    q: 'Quels moyens de paiement acceptez-vous en Côte d’Ivoire ?',
    a: 'Nous acceptons Wave, Orange Money, MTN MoMo et Moov Money (via CinetPay/PayDunya), les cartes bancaires Visa & Mastercard (Stripe), ainsi que le paiement à la livraison à Abidjan.',
  },
  {
    q: 'Comment taille la coupe oversize FATSLY ?',
    a: 'Nos t-shirts et sweats sont coupés ample avec épaules tombantes. Prenez votre taille habituelle pour le porté oversize signature, ou une taille en dessous pour un rendu plus ajusté.',
  },
  {
    q: 'Puis-je commander sans créer de compte ?',
    a: 'Oui, le paiement en invité est disponible en une page. Vous pouvez également créer votre compte après la commande pour suivre vos expéditions.',
  },
  {
    q: 'Comment suivre ma commande ?',
    a: 'Un code de suivi (type FAT-CI-1042) vous est communiqué immédiatement après validation sur la page de confirmation et par email. Utilisez la page « Suivi de commande » à tout moment.',
  },
];

export default function FaqPage() {
  return (
    <div className="max-w-[900px] mx-auto px-5 sm:px-8 py-12 lg:py-20">
      <div className="pb-6 border-b border-neutral-200 mb-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#1F4FD8]">
          Centre d’aide
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-extrabold uppercase tracking-tight mt-1">
          Questions fréquentes
        </h1>
      </div>

      <Accordion type="single" collapsible className="border-t border-neutral-200">
        {FAQS.map((item, idx) => (
          <AccordionItem key={idx} value={`faq-${idx}`}>
            <AccordionTrigger className="text-base">{item.q}</AccordionTrigger>
            <AccordionContent className="text-neutral-600">{item.a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
