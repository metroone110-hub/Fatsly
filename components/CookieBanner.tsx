'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from './ui/button';

export function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const consent = localStorage.getItem('fatsly_cookie_consent');
      if (!consent) {
        const timer = setTimeout(() => setVisible(true), 2500);
        return () => clearTimeout(timer);
      }
    } catch {}
  }, []);

  const handleChoice = (choice: 'accepted' | 'essential') => {
    try {
      localStorage.setItem('fatsly_cookie_consent', choice);
    } catch {}
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Préférences de cookies"
      className="fixed bottom-16 md:bottom-5 left-4 right-4 md:left-auto md:right-6 md:max-w-md z-40 bg-white border border-neutral-300 p-4 shadow-xl"
    >
      <p className="text-xs text-neutral-700 leading-relaxed mb-3">
        Nous utilisons des cookies essentiels pour mémoriser votre panier et vos préférences
        (langue, devise).{' '}
        <Link href="/confidentialite" className="underline font-semibold text-[#0A0A0A]">
          En savoir plus
        </Link>
        .
      </p>
      <div className="flex items-center justify-end gap-2">
        <Button variant="subtle" size="sm" onClick={() => handleChoice('essential')}>
          Essentiels uniquement
        </Button>
        <Button size="sm" onClick={() => handleChoice('accepted')}>
          Accepter
        </Button>
      </div>
    </div>
  );
}
