'use client';

import React from 'react';
import Link from 'next/link';
import { FatslyLogo } from './FatslyLogo';
import { FooterPaymentStrip } from './PaymentLogos';
import { PWAInstallButton } from './PWAInstall';
import { ZODIAC_SIGNS } from '@/lib/zodiac-data';
import { useStore } from '@/lib/store-context';
import { getT } from '@/lib/i18n';

export function Footer() {
  const { locale } = useStore();
  const t = getT(locale);

  return (
    <footer className="bg-[#0A0A0A] text-white pt-16 pb-24 md:pb-12 border-t border-neutral-800">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-14 border-b border-neutral-800">
          {/* Brand Column */}
          <div className="md:col-span-4 space-y-4">
            <FatslyLogo inverted />
            <p className="text-sm text-neutral-400 max-w-xs leading-relaxed">
              {t.footer.tagline}
            </p>
            <div className="flex items-center gap-5 pt-2 text-xs font-bold uppercase tracking-widest">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noreferrer"
                className="text-neutral-300 hover:text-white transition-colors"
              >
                Instagram
              </a>
              <a
                href="https://tiktok.com"
                target="_blank"
                rel="noreferrer"
                className="text-neutral-300 hover:text-white transition-colors"
              >
                TikTok
              </a>
              <Link href="/admin" className="text-neutral-500 hover:text-white transition-colors">
                Admin
              </Link>
            </div>
            <div className="pt-2">
              <PWAInstallButton variant="footer" />
            </div>
          </div>

          {/* Boutique */}
          <div className="md:col-span-2 space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-widest text-neutral-400">
              Boutique
            </h3>
            <ul className="space-y-2 text-sm text-neutral-300">
              <li><Link href="/collection" className="hover:text-white">Toute la collection</Link></li>
              <li><Link href="/signes" className="hover:text-white">Les 12 Signes</Link></li>
              <li><Link href="/collection?gender=homme" className="hover:text-white">Hommes</Link></li>
              <li><Link href="/collection?gender=femme" className="hover:text-white">Femmes</Link></li>
              <li><Link href="/collection?category=accessoires" className="hover:text-white">Accessoires</Link></li>
            </ul>
          </div>

          {/* Aide & Services */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-widest text-neutral-400">
              Services & Aide
            </h3>
            <ul className="space-y-2 text-sm text-neutral-300">
              <li><Link href="/suivi" className="hover:text-white">Suivi de commande</Link></li>
              <li><Link href="/guide-tailles" className="hover:text-white">Guide des tailles</Link></li>
              <li><Link href="/livraison-retours" className="hover:text-white">Livraison & Retours</Link></li>
              <li><Link href="/faq" className="hover:text-white">Questions fréquentes (FAQ)</Link></li>
              <li><Link href="/contact" className="hover:text-white">Contact</Link></li>
              <li><Link href="/a-propos" className="hover:text-white">À propos de FATSLY</Link></li>
            </ul>
          </div>

          {/* 12 Signes quick links */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-widest text-neutral-400">
              Collection Zodiaque
            </h3>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-neutral-400">
              {ZODIAC_SIGNS.map((s) => (
                <Link
                  key={s.slug}
                  href={`/signes/${s.slug}`}
                  className="hover:text-white transition-colors"
                >
                  <span className="font-mono text-neutral-600 mr-1.5 tabular-nums">{s.number}</span>
                  {locale === 'fr' ? s.nameFr : s.nameEn}
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Accepted Payments & Legal */}
        <div className="pt-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 text-xs text-neutral-400">
          <FooterPaymentStrip />

          <div className="flex flex-wrap items-center gap-5">
            <Link href="/mentions-legales" className="hover:text-white">
              Mentions légales
            </Link>
            <Link href="/cgv" className="hover:text-white">
              Conditions de vente
            </Link>
            <span>© {new Date().getFullYear()} FATSLY. {t.footer.rights}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
