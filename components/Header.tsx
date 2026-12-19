'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  Compass,
  Globe,
  Heart,
  Home,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Package,
  Phone,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { FatslyLogo } from './FatslyLogo';
import { PWAInstallButton } from './PWAInstall';
import { firebaseLogOut } from '@/lib/firebase';
import { useRealtime } from '@/lib/realtime-client';
import { useStore } from '@/lib/store-context';
import { getT } from '@/lib/i18n';
import { ZODIAC_SIGNS, getSignBySlug } from '@/lib/zodiac-data';
import { Currency, Locale } from '@/lib/types';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'F';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    locale,
    setLocale,
    currency,
    setCurrency,
    exchangeRates,
    announcement,
    announcementDismissed,
    dismissAnnouncement,
    cart,
    setCartOpen,
    favorites,
    user,
    authProvider,
    authReady,
    setUser,
    setSearchOpen,
  } = useStore();

  const { notifications, unreadCount, realtimeLive, demand, markNotificationsRead } = useRealtime();

  const t = getT(locale);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const userSign = getSignBySlug(user?.zodiacSign);
  const firstName = user?.fullName?.trim().split(/\s+/)[0] || 'Profil';

  const handleLogout = async () => {
    try {
      if (authProvider === 'firebase') {
        await firebaseLogOut();
      }
      await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      });
    } catch {
      // Ignore network hiccup on logout
    }
    setUser(null, null);
    setProfileOpen(false);
    setMobileMenuOpen(false);
    toast.success('Vous êtes déconnecté.');
    router.push('/');
  };

  const navItems = [
    { href: '/collection?filter=nouveautes', label: t.nav.new },
    { href: '/collection', label: t.nav.collection, hasMega: true },
    { href: '/signes', label: t.nav.signs },
    { href: '/collection?gender=homme', label: t.nav.men },
    { href: '/collection?gender=femme', label: t.nav.women },
    { href: '/collection?category=accessoires', label: t.nav.accessories },
    { href: '/contact', label: 'Showroom' },
    { href: '/a-propos', label: t.nav.about },
  ];

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-200">
        {/* Announcement bar */}
        {announcement.active && !announcementDismissed && (
          <div className="hidden sm:flex items-center justify-center relative h-8 bg-[#0A0A0A] text-white px-8 text-[11px] font-medium tracking-wider uppercase">
            <span>{locale === 'fr' ? announcement.textFr : announcement.textEn}</span>
            <button
              onClick={dismissAnnouncement}
              aria-label="Fermer l’annonce"
              className="absolute right-3 p-1 text-neutral-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Main navigation bar */}
        <div
          className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 h-12 sm:h-16 flex items-center justify-between gap-4 lg:gap-8"
          onMouseLeave={() => setMegaMenuOpen(false)}
        >
          {/* Left: Mobile trigger + Logo */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Menu"
              className="lg:hidden p-1.5 -ml-1.5 text-[#0A0A0A] hover:bg-neutral-100 rounded-xs cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link
              href="/"
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A]"
            >
              <FatslyLogo />
            </Link>
          </div>

          {/* Center: Desktop Nav Links */}
          <nav
            aria-label="Navigation principale"
            className="hidden lg:flex items-center gap-5 xl:gap-6"
          >
            {navItems.map((item) => {
              const isActive =
                item.href === '/collection'
                  ? pathname === '/collection'
                  : pathname.startsWith(item.href.split('?')[0]);
              return (
                <div
                  key={item.label}
                  onMouseEnter={() => setMegaMenuOpen(Boolean(item.hasMega))}
                  className="relative py-2"
                >
                  <Link
                    href={item.href}
                    className={cn(
                      'text-xs font-semibold uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors hover:text-[#0A0A0A] relative pb-1',
                      isActive
                        ? 'text-[#0A0A0A] border-b-2 border-[#E10600]'
                        : 'text-neutral-600'
                    )}
                  >
                    {item.label}
                  </Link>
                </div>
              );
            })}
          </nav>

          {/* Right: Actions */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 relative">
            <PWAInstallButton variant="header" className="mr-1" />
            <button
              onClick={() => setSearchOpen(true)}
              aria-label={t.nav.search}
              className="p-2 text-[#0A0A0A] hover:bg-neutral-100 rounded-xs transition-colors cursor-pointer"
            >
              <Search className="h-4 w-4 sm:h-[18px] sm:w-[18px]" strokeWidth={1.75} />
            </button>

            {/* Live WebSocket Notifications Bell */}
            <div className="relative">
              <button
                onClick={() => {
                  const next = !notifOpen;
                  setNotifOpen(next);
                  setProfileOpen(false);
                  setSettingsOpen(false);
                  if (next) markNotificationsRead();
                }}
                aria-label="Activité en direct"
                className="relative p-2 text-[#0A0A0A] hover:bg-neutral-100 rounded-xs transition-colors cursor-pointer"
              >
                <Bell className="h-4 w-4 sm:h-[18px] sm:w-[18px]" strokeWidth={1.75} />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 bg-[#E10600] text-white text-[9px] font-bold flex items-center justify-center rounded-full tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  onMouseLeave={() => setNotifOpen(false)}
                  className="absolute right-0 mt-2 w-80 bg-white border border-neutral-200 shadow-xl p-4 z-50 space-y-3"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
                    <span className="text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                      Activité en direct
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-600">
                      <span
                        className={cn(
                          'h-2 w-2 rounded-full',
                          realtimeLive ? 'bg-[#10B981]' : 'bg-amber-400'
                        )}
                      />
                      <span>{realtimeLive ? 'Temps réel' : 'Sync'}</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 bg-[#F7F7F7] p-2.5 text-center border border-neutral-200">
                    <div>
                      <p className="text-[10px] uppercase text-neutral-500">En file</p>
                      <p className="text-sm font-extrabold tabular-nums">
                        {demand.pendingCount + demand.activeRequests}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-neutral-500">Attente</p>
                      <p className="text-sm font-extrabold tabular-nums">
                        {demand.estimatedWaitMin}m
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-neutral-500">Demande</p>
                      <p className="text-sm font-extrabold">{demand.demandLabel}</p>
                    </div>
                  </div>

                  <div className="max-h-56 overflow-y-auto divide-y divide-neutral-100">
                    {notifications.length === 0 ? (
                      <p className="py-4 text-xs text-neutral-500 text-center">
                        Aucune notification récente.
                      </p>
                    ) : (
                      notifications.slice(0, 6).map((n) => (
                        <div key={n.id} className="py-2 text-xs space-y-0.5">
                          <p className="font-semibold text-[#0A0A0A]">{n.message}</p>
                          <p className="text-[10px] text-neutral-400 font-mono">
                            {new Date(n.createdAt).toLocaleTimeString('fr-FR', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </div>
                      ))
                    )}
                  </div>

                  <Link
                    href="/suivi"
                    onClick={() => setNotifOpen(false)}
                    className="block text-center py-2 text-[11px] font-bold uppercase tracking-wider bg-[#0A0A0A] text-white hover:bg-neutral-800 transition-colors"
                  >
                    Suivi des commandes en direct
                  </Link>
                </div>
              )}
            </div>

            <Link
              href="/favoris"
              aria-label={t.nav.favorites}
              className="relative p-2 text-[#0A0A0A] hover:bg-neutral-100 rounded-xs transition-colors"
            >
              <Heart className="h-4 w-4 sm:h-[18px] sm:w-[18px]" strokeWidth={1.75} />
              {favorites.length > 0 && (
                <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 bg-[#E10600] text-white text-[9px] font-bold flex items-center justify-center rounded-full tabular-nums">
                  {favorites.length}
                </span>
              )}
            </Link>

            <button
              onClick={() => setCartOpen(true)}
              aria-label={t.nav.cart}
              className="relative p-2 text-[#0A0A0A] hover:bg-neutral-100 rounded-xs transition-colors cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4 sm:h-[18px] sm:w-[18px]" strokeWidth={1.75} />
              {cartCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 bg-[#0A0A0A] text-white text-[9px] font-bold flex items-center justify-center rounded-full tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>

            {/* Auth / Profile Control (Desktop & Tablet) */}
            {!authReady ? (
              <div className="hidden sm:block h-8 w-24 rounded-xs bg-neutral-100 animate-pulse" />
            ) : user ? (
              <div className="relative hidden sm:block">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((prev) => !prev);
                    setNotifOpen(false);
                    setSettingsOpen(false);
                  }}
                  aria-label="Mon profil"
                  className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 bg-[#F7F7F7] hover:bg-neutral-200 border border-neutral-300 rounded-full transition-colors cursor-pointer"
                >
                  <span className="relative h-6 w-6 rounded-full bg-[#0A0A0A] text-white text-[10px] font-extrabold flex items-center justify-center">
                    {getInitials(user.fullName)}
                    <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-[#10B981] border border-white" />
                  </span>
                  <span className="text-xs font-bold text-[#0A0A0A] max-w-[96px] truncate">
                    {firstName}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-neutral-500" />
                </button>

                {profileOpen && (
                  <div
                    onMouseLeave={() => setProfileOpen(false)}
                    className="absolute right-0 mt-2 w-72 bg-white border border-neutral-200 shadow-xl p-4 z-50 space-y-3"
                  >
                    <div className="flex items-start gap-3 pb-3 border-b border-neutral-100">
                      <span className="h-10 w-10 rounded-full bg-[#0A0A0A] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                        {getInitials(user.fullName)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-sm text-[#0A0A0A] truncate">
                          {user.fullName}
                        </p>
                        <p className="text-xs text-neutral-500 truncate flex items-center gap-1">
                          <Mail className="h-3 w-3 shrink-0" />
                          <span className="truncate">{user.email}</span>
                        </p>
                        {user.emailVerified && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#10B981] mt-1">
                            <ShieldCheck className="h-3 w-3" />
                            <span>
                              {authProvider === 'firebase'
                                ? 'Compte vérifié Firebase'
                                : 'E-mail vérifié OTP'}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs text-neutral-600">
                      <p className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-neutral-500">
                          <Phone className="h-3.5 w-3.5" />
                          <span>Téléphone</span>
                        </span>
                        <span className="font-semibold text-[#0A0A0A]">
                          {user.phone || 'Non renseigné'}
                        </span>
                      </p>
                      <p className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-neutral-500">
                          <Compass className="h-3.5 w-3.5" />
                          <span>Signe</span>
                        </span>
                        <span className="font-semibold text-[#0A0A0A]">
                          {userSign ? `${userSign.symbol} ${userSign.nameFr}` : 'Non défini'}
                        </span>
                      </p>
                      <p className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-neutral-500">
                          <MapPin className="h-3.5 w-3.5" />
                          <span>Adresses</span>
                        </span>
                        <span className="font-semibold text-[#0A0A0A]">
                          {user.addresses.length}
                        </span>
                      </p>
                    </div>

                    <div className="pt-2 border-t border-neutral-100 space-y-2">
                      <Link
                        href="/compte"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center justify-between w-full px-3 py-2 bg-[#0A0A0A] text-white text-xs font-bold uppercase tracking-wider hover:bg-neutral-800 transition-colors"
                      >
                        <span>Mon Profil & Informations</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                      <div className="grid grid-cols-2 gap-2">
                        <Link
                          href="/suivi"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center justify-center gap-1.5 py-2 border border-neutral-200 text-[11px] font-semibold hover:border-[#0A0A0A]"
                        >
                          <Package className="h-3.5 w-3.5" />
                          <span>Commandes</span>
                        </Link>
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="flex items-center justify-center gap-1.5 py-2 border border-neutral-200 text-[11px] font-semibold text-[#E10600] hover:border-[#E10600] cursor-pointer"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          <span>Déconnexion</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/connexion"
                aria-label={t.nav.account}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 border border-neutral-300 hover:border-[#0A0A0A] text-xs font-bold uppercase tracking-wider text-[#0A0A0A] transition-colors whitespace-nowrap"
              >
                <User className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Connexion</span>
              </Link>
            )}

            {/* Locale & Currency Settings */}
            <div className="relative">
              <button
                onClick={() => {
                  setSettingsOpen((prev) => !prev);
                  setProfileOpen(false);
                  setNotifOpen(false);
                }}
                aria-label="Paramètres langue et devise"
                className="flex items-center gap-1 px-2 py-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-700 hover:bg-neutral-100 rounded-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Globe className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span className="hidden md:inline">
                  {locale.toUpperCase()} · {currency}
                </span>
              </button>

              {settingsOpen && (
                <div
                  onMouseLeave={() => setSettingsOpen(false)}
                  className="absolute right-0 mt-2 w-52 bg-white border border-neutral-200 shadow-lg p-4 z-50"
                >
                  <div className="mb-3">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 mb-2">
                      Langue
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['fr', 'en'] as Locale[]).map((l) => (
                        <button
                          key={l}
                          onClick={() => setLocale(l)}
                          className={cn(
                            'py-1.5 text-xs font-semibold uppercase border transition-colors cursor-pointer',
                            locale === l
                              ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                              : 'bg-white text-neutral-700 border-neutral-200 hover:border-[#0A0A0A]'
                          )}
                        >
                          {l === 'fr' ? 'Français' : 'English'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 mb-2">
                      Devise
                    </p>
                    <div className="grid grid-cols-3 gap-1">
                      {(['FCFA', 'EUR', 'USD'] as Currency[]).map((c) => (
                        <button
                          key={c}
                          onClick={() => setCurrency(c)}
                          className={cn(
                            'py-1.5 text-[11px] font-semibold border transition-colors cursor-pointer',
                            currency === c
                              ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                              : 'bg-white text-neutral-700 border-neutral-200 hover:border-[#0A0A0A]'
                          )}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                    <p className="text-[10px] text-neutral-500 mt-2 tabular-nums">
                      {exchangeRates.live ? 'Taux en direct : ' : 'Taux ref. : '}1 € ≈{' '}
                      {Math.round(exchangeRates.fcfaPerEur)} FCFA · 1 $ ≈{' '}
                      {Math.round(exchangeRates.fcfaPerUsd)} FCFA
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Desktop Mega Menu on Collection Hover */}
        <AnimatePresence>
          {megaMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              onMouseEnter={() => setMegaMenuOpen(true)}
              onMouseLeave={() => setMegaMenuOpen(false)}
              className="hidden lg:block absolute left-0 right-0 bg-white border-b border-neutral-200 shadow-lg"
            >
              <div className="max-w-[1440px] mx-auto px-10 py-8 grid grid-cols-12 gap-8">
                <div className="col-span-3 space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-neutral-400">
                    Catégories
                  </p>
                  <ul className="space-y-2 text-sm font-medium">
                    <li>
                      <Link
                        href="/collection"
                        onClick={() => setMegaMenuOpen(false)}
                        className="hover:text-[#E10600] transition-colors"
                      >
                        Toute la collection
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/collection?category=t-shirts"
                        onClick={() => setMegaMenuOpen(false)}
                        className="hover:text-[#E10600] transition-colors"
                      >
                        T-Shirts Oversize
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/collection?category=debardeurs"
                        onClick={() => setMegaMenuOpen(false)}
                        className="hover:text-[#E10600] transition-colors"
                      >
                        Débardeurs
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/collection?category=manches-longues"
                        onClick={() => setMegaMenuOpen(false)}
                        className="hover:text-[#E10600] transition-colors"
                      >
                        Manches Longues
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/collection?category=sweats"
                        onClick={() => setMegaMenuOpen(false)}
                        className="hover:text-[#E10600] transition-colors"
                      >
                        Sweats Heavyweight
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/collection?category=pantalons"
                        onClick={() => setMegaMenuOpen(false)}
                        className="hover:text-[#E10600] transition-colors"
                      >
                        Pantalons Cargo
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/collection?category=casquettes"
                        onClick={() => setMegaMenuOpen(false)}
                        className="hover:text-[#E10600] transition-colors"
                      >
                        Casquettes & Accessoires
                      </Link>
                    </li>
                  </ul>
                </div>

                <div className="col-span-5 space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-neutral-400">
                    Les 12 Signes
                  </p>
                  <div className="grid grid-cols-3 gap-x-4 gap-y-2 text-xs font-medium">
                    {ZODIAC_SIGNS.map((sign) => (
                      <Link
                        key={sign.slug}
                        href={`/signes/${sign.slug}`}
                        onClick={() => setMegaMenuOpen(false)}
                        className="flex items-center gap-2 py-1 text-neutral-700 hover:text-[#0A0A0A] transition-colors"
                      >
                        <span className="font-mono text-[10px] text-neutral-400 tabular-nums">
                          {sign.number}
                        </span>
                        <span>{locale === 'fr' ? sign.nameFr : sign.nameEn}</span>
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="col-span-4">
                  <Link
                    href="/collection?category=sweats"
                    onClick={() => setMegaMenuOpen(false)}
                    className="group block relative aspect-[16/10] bg-[#F5F5F5] overflow-hidden"
                  >
                    <Image
                      src="/assets/products/hero-campaign.jpg"
                      alt="FATSLY Nouvelle Capsule Capuches Zippées"
                      fill
                      sizes="400px"
                      referrerPolicy="no-referrer"
                      className="object-cover object-[center_20%] transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent flex flex-col justify-end p-4 text-white">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-300">
                        Capsule · 6 Coloris
                      </span>
                      <span className="font-display text-lg font-extrabold uppercase">
                        Capuches Zippées FATSLY
                      </span>
                    </div>
                  </Link>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Mobile Full-Screen Hamburger Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, x: '-100%' }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: '-100%' }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-50 bg-white flex flex-col overflow-y-auto lg:hidden"
          >
            <div className="flex items-center justify-between px-5 h-14 border-b border-neutral-200">
              <FatslyLogo />
              <button
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Fermer le menu"
                className="p-2 text-[#0A0A0A]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Profile Card inside Mobile Drawer when signed in (replaces login) */}
            <div className="px-5 pt-4">
              {user ? (
                <div className="p-4 bg-[#F7F7F7] border border-neutral-200 space-y-3">
                  <div className="flex items-center gap-3">
                    <span className="h-10 w-10 rounded-full bg-[#0A0A0A] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                      {getInitials(user.fullName)}
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-sm truncate">{user.fullName}</p>
                      <p className="text-xs text-neutral-500 truncate">{user.email}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/compte"
                      onClick={() => setMobileMenuOpen(false)}
                      className="py-2 text-center bg-[#0A0A0A] text-white text-xs font-bold uppercase tracking-wider"
                    >
                      Mon Profil
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="py-2 text-center border border-neutral-300 bg-white text-xs font-bold uppercase tracking-wider text-[#E10600]"
                    >
                      Déconnexion
                    </button>
                  </div>
                </div>
              ) : (
                <Link
                  href="/connexion"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between p-3.5 bg-[#0A0A0A] text-white text-xs font-bold uppercase tracking-wider"
                >
                  <span>Connexion / Créer un compte</span>
                  <ChevronRight className="h-4 w-4" />
                </Link>
              )}
            </div>

            <nav className="flex-1 px-5 py-4 space-y-1">
              {navItems.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between py-3.5 border-b border-neutral-100 font-display text-xl font-bold uppercase tracking-tight text-[#0A0A0A]"
                >
                  <span>{item.label}</span>
                  <ChevronRight className="h-4 w-4 text-neutral-400" />
                </Link>
              ))}
              <div className="pt-5 space-y-3">
                <PWAInstallButton variant="menu" />
                <Link
                  href="/suivi"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block text-sm font-medium text-neutral-600"
                >
                  Suivi de commande
                </Link>
                <Link
                  href="/guide-tailles"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block text-sm font-medium text-neutral-600"
                >
                  Guide des tailles
                </Link>
                <Link
                  href="/contact"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block text-sm font-medium text-neutral-600"
                >
                  Contact
                </Link>
              </div>
            </nav>

            <div className="p-5 border-t border-neutral-200 bg-neutral-50 flex items-center justify-between">
              <div className="flex gap-2">
                {(['fr', 'en'] as Locale[]).map((l) => (
                  <button
                    key={l}
                    onClick={() => setLocale(l)}
                    className={cn(
                      'px-3 py-1.5 text-xs font-bold uppercase border',
                      locale === l
                        ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                        : 'bg-white border-neutral-300'
                    )}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <div className="flex gap-1.5">
                {(['FCFA', 'EUR', 'USD'] as Currency[]).map((c) => (
                  <button
                    key={c}
                    onClick={() => setCurrency(c)}
                    className={cn(
                      'px-2.5 py-1.5 text-xs font-bold border',
                      currency === c
                        ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                        : 'bg-white border-neutral-300'
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navigation mobile rapide"
        className="fixed bottom-0 left-0 right-0 z-40 h-13 bg-white border-t border-neutral-200 flex items-center justify-around px-2 md:hidden"
      >
        <Link
          href="/"
          className={cn(
            'flex flex-col items-center justify-center gap-0.5 min-w-[44px] py-1 text-[10px] font-semibold',
            pathname === '/' ? 'text-[#0A0A0A]' : 'text-neutral-500'
          )}
        >
          <Home className="h-4 w-4" />
          <span>{t.nav.home}</span>
        </Link>
        <button
          onClick={() => setSearchOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 min-w-[44px] py-1 text-[10px] font-semibold text-neutral-500"
        >
          <Search className="h-4 w-4" />
          <span>{t.nav.search}</span>
        </button>
        <Link
          href="/favoris"
          className={cn(
            'relative flex flex-col items-center justify-center gap-0.5 min-w-[44px] py-1 text-[10px] font-semibold',
            pathname === '/favoris' ? 'text-[#0A0A0A]' : 'text-neutral-500'
          )}
        >
          <Heart className="h-4 w-4" />
          <span>{t.nav.favorites}</span>
        </Link>
        <button
          onClick={() => setCartOpen(true)}
          className="relative flex flex-col items-center justify-center gap-0.5 min-w-[44px] py-1 text-[10px] font-semibold text-neutral-500"
        >
          <ShoppingBag className="h-4 w-4" />
          {cartCount > 0 && (
            <span className="absolute top-0.5 right-2 min-w-[14px] h-[14px] px-1 bg-[#E10600] text-white text-[9px] font-bold flex items-center justify-center rounded-full tabular-nums">
              {cartCount}
            </span>
          )}
          <span>{t.nav.cart}</span>
        </button>
        <Link
          href={authReady && user ? '/compte' : '/connexion'}
          className={cn(
            'flex flex-col items-center justify-center gap-0.5 min-w-[44px] py-1 text-[10px] font-semibold',
            pathname === '/compte' || pathname === '/connexion'
              ? 'text-[#0A0A0A]'
              : 'text-neutral-500'
          )}
        >
          {authReady && user ? (
            <span className="h-4 w-4 rounded-full bg-[#0A0A0A] text-white text-[8px] font-extrabold flex items-center justify-center">
              {getInitials(user.fullName)}
            </span>
          ) : (
            <User className="h-4 w-4" />
          )}
          <span>{authReady && user ? 'Profil' : 'Connexion'}</span>
        </Link>
      </nav>
    </>
  );
}
