'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { Download, PlusSquare, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { useStore } from '@/lib/store-context';
import { cn } from '@/lib/utils';

const BANNER_DISMISSED_KEY = 'fatsly_pwa_banner_dismissed_v1';

interface PWAInstallButtonProps {
  variant?: 'header' | 'menu' | 'footer';
  className?: string;
}

export function PWAInstallButton({ variant = 'header', className }: PWAInstallButtonProps) {
  const { locale } = useStore();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  // Show when native prompt is ready, or on iOS / menu / footer with step-by-step instructions
  const shouldShow =
    isInstallable || isIOS || variant === 'menu' || variant === 'footer';

  if (!shouldShow) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'header' && (
        <button
          type="button"
          onClick={handleClick}
          aria-label={locale === 'fr' ? 'Installer l’application FATSLY' : 'Install FATSLY app'}
          className={cn(
            'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider border border-[#0A0A0A] text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0',
            className
          )}
        >
          <Download className="h-3.5 w-3.5" />
          <span>{locale === 'fr' ? 'App' : 'App'}</span>
        </button>
      )}

      {variant === 'menu' && (
        <button
          type="button"
          onClick={handleClick}
          className={cn(
            'w-full flex items-center justify-center gap-2.5 bg-[#0A0A0A] text-white px-4 py-3 text-xs font-bold uppercase tracking-wider hover:bg-neutral-800 transition-colors cursor-pointer',
            className
          )}
        >
          <Smartphone className="h-4 w-4" />
          <span>
            {locale === 'fr'
              ? 'Installer l’application FATSLY'
              : 'Install FATSLY App'}
          </span>
        </button>
      )}

      {variant === 'footer' && (
        <button
          type="button"
          onClick={handleClick}
          className={cn(
            'inline-flex items-center gap-2 border border-neutral-700 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-200 hover:border-white hover:text-white transition-colors cursor-pointer',
            className
          )}
        >
          <Download className="h-3.5 w-3.5" />
          <span>
            {locale === 'fr' ? 'Installer sur l’écran' : 'Install on Home Screen'}
          </span>
        </button>
      )}

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={locale === 'fr' ? 'Installer FATSLY' : 'Install FATSLY'}
          className="fixed inset-0 z-[110] bg-black/60 flex items-end sm:items-center justify-center p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm bg-white text-[#0A0A0A] border border-neutral-200 p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="relative h-11 w-11 bg-[#0A0A0A] overflow-hidden shrink-0">
                  <Image
                    src="/pwa-192x192.png"
                    alt="FATSLY"
                    fill
                    sizes="44px"
                    referrerPolicy="no-referrer"
                    className="object-cover"
                  />
                </div>
                <div>
                  <h3 className="font-display text-base font-extrabold uppercase tracking-tight">
                    {locale === 'fr' ? 'Installer FATSLY' : 'Install FATSLY'}
                  </h3>
                  <p className="text-[11px] text-neutral-500">
                    {locale === 'fr'
                      ? 'Accès rapide depuis votre écran d’accueil'
                      : 'Quick access from your home screen'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={locale === 'fr' ? 'Fermer' : 'Close'}
                className="p-1 text-neutral-500 hover:text-[#0A0A0A] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-xs text-neutral-700 leading-relaxed border-t border-b border-neutral-200 py-4">
                <li className="flex items-start gap-2.5">
                  <span className="h-5 w-5 bg-[#0A0A0A] text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    {locale === 'fr' ? (
                      <>
                        Appuyez sur le bouton{' '}
                        <strong className="inline-flex items-center gap-1 text-[#0A0A0A]">
                          <Share className="h-3.5 w-3.5 inline" /> Partager
                        </strong>{' '}
                        dans la barre de Safari.
                      </>
                    ) : (
                      <>
                        Tap the{' '}
                        <strong className="inline-flex items-center gap-1 text-[#0A0A0A]">
                          <Share className="h-3.5 w-3.5 inline" /> Share
                        </strong>{' '}
                        button in Safari.
                      </>
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="h-5 w-5 bg-[#0A0A0A] text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    {locale === 'fr' ? (
                      <>
                        Faites défiler puis appuyez sur{' '}
                        <strong className="inline-flex items-center gap-1 text-[#0A0A0A]">
                          <PlusSquare className="h-3.5 w-3.5 inline" /> Sur l’écran d’accueil
                        </strong>
                        .
                      </>
                    ) : (
                      <>
                        Scroll down and tap{' '}
                        <strong className="inline-flex items-center gap-1 text-[#0A0A0A]">
                          <PlusSquare className="h-3.5 w-3.5 inline" /> Add to Home Screen
                        </strong>
                        .
                      </>
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="h-5 w-5 bg-[#0A0A0A] text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    {locale === 'fr'
                      ? 'Validez avec « Ajouter » en haut à droite.'
                      : 'Confirm with "Add" in the top right.'}
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs text-neutral-700 leading-relaxed border-t border-b border-neutral-200 py-4">
                <li>
                  1.{' '}
                  {locale === 'fr'
                    ? 'Ouvrez le menu de votre navigateur (⋮ ou icône d’installation dans la barre d’adresse).'
                    : 'Open your browser menu (⋮ or install icon in the address bar).'}
                </li>
                <li>
                  2.{' '}
                  {locale === 'fr'
                    ? 'Sélectionnez « Installer l’application » ou « Ajouter à l’écran d’accueil ».'
                    : 'Select "Install app" or "Add to Home screen".'}
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full bg-[#0A0A0A] text-white py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              {locale === 'fr' ? 'Compris' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function PWACompanion() {
  const { locale } = useStore();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [bannerVisible, setBannerVisible] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [isOnline, setIsOnline] = useState(true);

  // Register lightweight service worker
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  }, []);

  // Track online/offline connectivity
  useEffect(() => {
    const syncOnline = () => setIsOnline(navigator.onLine);
    syncOnline();
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  // Show discreet install banner once user can install (dismissible)
  useEffect(() => {
    if (isInstalled || (!isInstallable && !isIOS)) {
      return;
    }
    try {
      const dismissed = localStorage.getItem(BANNER_DISMISSED_KEY);
      if (dismissed) return;
    } catch {}
    const timer = window.setTimeout(() => setBannerVisible(true), 4500);
    return () => window.clearTimeout(timer);
  }, [isInstallable, isIOS, isInstalled]);

  const showInstallBanner = bannerVisible && !isInstalled && (isInstallable || isIOS);

  const dismissBanner = () => {
    setBannerVisible(false);
    try {
      localStorage.setItem(BANNER_DISMISSED_KEY, '1');
    } catch {}
  };

  const handleBannerInstall = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) dismissBanner();
      return;
    }
    setShowIOSGuide(true);
  };

  return (
    <>
      {!isOnline && (
        <div
          role="status"
          className="fixed top-14 sm:top-26 left-1/2 -translate-x-1/2 z-[95] flex items-center gap-2 bg-[#0A0A0A] text-white border border-neutral-700 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider shadow-lg whitespace-nowrap"
        >
          <WifiOff className="h-3.5 w-3.5 text-amber-400" />
          <span>
            {locale === 'fr' ? 'Mode hors ligne' : 'Offline Mode'}
          </span>
        </div>
      )}

      {showInstallBanner && (
        <div
          role="dialog"
          aria-label={locale === 'fr' ? 'Installer FATSLY sur l’écran d’accueil' : 'Install FATSLY'}
          className="fixed bottom-[68px] md:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:w-[340px] z-[80] bg-[#0A0A0A] text-white border border-neutral-700 p-3.5 shadow-2xl flex items-center gap-3"
        >
          <div className="relative h-10 w-10 bg-white/10 overflow-hidden shrink-0">
            <Image
              src="/pwa-192x192.png"
              alt="FATSLY"
              fill
              sizes="40px"
              referrerPolicy="no-referrer"
              className="object-cover"
            />
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-xs font-extrabold uppercase tracking-wider truncate">
              {locale === 'fr' ? 'Application FATSLY' : 'FATSLY App'}
            </p>
            <p className="text-[11px] text-neutral-300 truncate">
              {locale === 'fr'
                ? 'Installer sur votre écran d’accueil'
                : 'Add to your home screen'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleBannerInstall}
            className="bg-white text-[#0A0A0A] px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider hover:bg-neutral-200 transition-colors cursor-pointer shrink-0"
          >
            {locale === 'fr' ? 'Installer' : 'Install'}
          </button>

          <button
            type="button"
            onClick={dismissBanner}
            aria-label={locale === 'fr' ? 'Fermer' : 'Dismiss'}
            className="p-1 text-neutral-400 hover:text-white cursor-pointer shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[110] bg-black/60 flex items-end sm:items-center justify-center p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm bg-white text-[#0A0A0A] border border-neutral-200 p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="relative h-11 w-11 bg-[#0A0A0A] overflow-hidden shrink-0">
                  <Image
                    src="/pwa-192x192.png"
                    alt="FATSLY"
                    fill
                    sizes="44px"
                    referrerPolicy="no-referrer"
                    className="object-cover"
                  />
                </div>
                <div>
                  <h3 className="font-display text-base font-extrabold uppercase">
                    iPhone / iPad
                  </h3>
                  <p className="text-[11px] text-neutral-500">
                    {locale === 'fr' ? 'Installer sur l’écran d’accueil' : 'Add to Home Screen'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Fermer"
                className="p-1 text-neutral-500 hover:text-[#0A0A0A] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="space-y-3 text-xs text-neutral-700 leading-relaxed border-t border-b border-neutral-200 py-4">
              <li>
                1.{' '}
                {locale === 'fr' ? (
                  <>
                    Appuyez sur{' '}
                    <strong className="inline-flex items-center gap-1 text-[#0A0A0A]">
                      <Share className="h-3.5 w-3.5 inline" /> Partager
                    </strong>{' '}
                    en bas de Safari.
                  </>
                ) : (
                  <>
                    Tap{' '}
                    <strong className="inline-flex items-center gap-1 text-[#0A0A0A]">
                      <Share className="h-3.5 w-3.5 inline" /> Share
                    </strong>{' '}
                    in Safari.
                  </>
                )}
              </li>
              <li>
                2.{' '}
                {locale === 'fr' ? (
                  <>
                    Sélectionnez{' '}
                    <strong className="inline-flex items-center gap-1 text-[#0A0A0A]">
                      <PlusSquare className="h-3.5 w-3.5 inline" /> Sur l’écran d’accueil
                    </strong>
                    .
                  </>
                ) : (
                  <>
                    Tap{' '}
                    <strong className="inline-flex items-center gap-1 text-[#0A0A0A]">
                      <PlusSquare className="h-3.5 w-3.5 inline" /> Add to Home Screen
                    </strong>
                    .
                  </>
                )}
              </li>
            </ol>
            <button
              type="button"
              onClick={() => {
                setShowIOSGuide(false);
                dismissBanner();
              }}
              className="w-full bg-[#0A0A0A] text-white py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              {locale === 'fr' ? 'Compris' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
