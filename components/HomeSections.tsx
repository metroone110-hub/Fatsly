'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Check,
  Image as ImageIcon,
  Layers,
  MapPin,
  Pause,
  Play,
  ShieldCheck,
  Shirt,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useStore } from '@/lib/store-context';
import { formatPrice, getT } from '@/lib/i18n';
import { ZODIAC_SIGNS } from '@/lib/zodiac-data';
import { HOODIE_3D_MODEL_URL } from '@/lib/catalog-data';
import { ProductCard } from './ProductCard';
import { StudioShowroomMap } from './StudioShowroomMap';
import { TurnstileWidget } from './TurnstileWidget';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

const Hoodie3DViewer = dynamic(
  () => import('./Hoodie3DViewer').then((mod) => mod.Hoodie3DViewer),
  { ssr: false }
);

gsap.registerPlugin(ScrollTrigger);

const HOODIE_SHOWCASE_VARIANTS = [
  {
    key: 'noir',
    labelFr: 'Noir Profond',
    labelEn: 'Deep Black',
    hex: '#0A0A0A',
    image: '/assets/products/hoodie-noir.jpg',
    slug: 'capuche-zippee-noir',
  },
  {
    key: 'blanc',
    labelFr: 'Blanc Optique',
    labelEn: 'Optic White',
    hex: '#F5F5F3',
    image: '/assets/products/hoodie-blanc.png',
    slug: 'capuche-zippee-blanc',
  },
  {
    key: 'vert',
    labelFr: 'Vert Forêt',
    labelEn: 'Forest Green',
    hex: '#23543E',
    image: '/assets/products/hoodie-vert.png',
    slug: 'capuche-zippee-vert',
  },
  {
    key: 'marron',
    labelFr: 'Marron Chocolat',
    labelEn: 'Espresso Brown',
    hex: '#6B422E',
    image: '/assets/products/hoodie-marron.png',
    slug: 'capuche-zippee-marron',
  },
  {
    key: 'rose',
    labelFr: 'Rose Studio',
    labelEn: 'Studio Rose',
    hex: '#E89EB0',
    image: '/assets/products/hoodie-rose.png',
    slug: 'capuche-zippee-rose',
  },
  {
    key: 'creme',
    labelFr: 'Crème Signature',
    labelEn: 'Signature Cream',
    hex: '#EAE0D0',
    image: '/assets/products/hoodie-creme.png',
    slug: 'capuche-zippee-creme',
  },
];

const HERO_SLIDES = [
  {
    id: 'campaign',
    videoUrl:
      'https://pub-48765371e5c74b95803e9a0359b5c404.r2.dev/FATSLY_streetwear_fashion_commer%E2%80%A6_6ea59c9a.mp4',
    poster: '/assets/products/hero-campaign.jpg',
    labelFr: 'Film 01',
    labelEn: 'Film 01',
    kickerFr: 'DROP 01 · COLLECTION ZODIAQUE',
    kickerEn: 'DROP 01 · ZODIAC COLLECTION',
    headlineFr: 'PORTE TON SIGNE.',
    headlineEn: 'WEAR YOUR SIGN.',
    subFr: 'Capuches zippées 460g & T-shirts oversize 280g. Douze signes, une identité.',
    subEn: '460gsm Zip Hoodies & 280gsm Oversize Tees. Twelve signs, one identity.',
  },
  {
    id: 'hoodies',
    videoUrl:
      'https://pub-48765371e5c74b95803e9a0359b5c404.r2.dev/Creating_streetwear_product_comm%E2%80%A6_522a86a5.mp4',
    poster: '/assets/products/hoodie-noir.jpg',
    labelFr: 'Film 02',
    labelEn: 'Film 02',
    kickerFr: 'NOUVELLE CAPSULE · 6 COLORIS',
    kickerEn: 'NEW CAPSULE · 6 COLORWAYS',
    headlineFr: 'CAPUCHE ZIPPÉE 01.',
    headlineEn: 'ZIP HOODIE 01.',
    subFr: 'Disponible en Noir, Blanc, Vert, Marron, Rose et Crème.',
    subEn: 'Available in Black, White, Green, Brown, Rose & Cream.',
  },
];

const CATEGORY_TILES = [
  {
    href: '/collection?category=sweats',
    titleFr: 'Capuches Zippées',
    titleEn: 'Zip Hoodies',
    metaFr: 'Nouveau · 6 Coloris',
    metaEn: 'New · 6 Colors',
    image: '/assets/products/hoodie-creme.png',
  },
  {
    href: '/collection?category=t-shirts',
    titleFr: 'T-Shirts Oversize',
    titleEn: 'Oversize Tees',
    metaFr: 'Coton Peigné 280g',
    metaEn: '280gsm Cotton',
    image: '/assets/products/tee-belier.jpg',
  },
  {
    href: '/collection?category=manches-longues',
    titleFr: 'Manches Longues',
    titleEn: 'Long Sleeves',
    metaFr: 'Gémeaux & Scorpion',
    metaEn: 'Gemini & Scorpio',
    image: '/assets/products/ls-scorpion.png',
  },
  {
    href: '/collection?category=casquettes',
    titleFr: 'Accessoires Prêts',
    titleEn: 'Ready Accessories',
    metaFr: 'Livraison 24h Abidjan',
    metaEn: '24h Delivery',
    image: '/assets/products/tee-taureau.jpg',
  },
];

export function HomeSections() {
  const { locale, currency, products } = useStore();
  const t = getT(locale);
  const rootRef = useRef<HTMLDivElement>(null);
  const signsTrackRef = useRef<HTMLDivElement>(null);

  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const [heroPlaying, setHeroPlaying] = useState(true);
  const [heroMuted, setHeroMuted] = useState(true);
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [videoProgress, setVideoProgress] = useState(0);
  const [activeHoodieIdx, setActiveHoodieIdx] = useState(0);
  const [hoodieViewMode, setHoodieViewMode] = useState<'photo' | '3d'>('photo');

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterTurnstile, setNewsletterTurnstile] = useState('');
  const [newsletterLoading, setNewsletterLoading] = useState(false);
  const [newsletterDone, setNewsletterDone] = useState(false);

  // Sync dual preloaded hero videos: play active film seamlessly, keep next buffered
  useEffect(() => {
    videoRefs.current.forEach((vid, idx) => {
      if (!vid) return;
      vid.muted = heroMuted;
      if (idx === heroSlideIdx) {
        if (heroPlaying) {
          const playPromise = vid.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {});
          }
        } else {
          vid.pause();
        }
      } else {
        vid.pause();
        if (vid.currentTime > 0) {
          try {
            vid.currentTime = 0;
          } catch {}
        }
      }
    });
  }, [heroSlideIdx, heroPlaying, heroMuted]);

  const handleSelectHeroSlide = (idx: number) => {
    if (idx === heroSlideIdx) return;
    setVideoProgress(0);
    setHeroSlideIdx(idx);
    setHeroPlaying(true);
  };

  const handleHeroVideoEnded = (idx: number) => {
    if (idx !== heroSlideIdx) return;
    setVideoProgress(0);
    setHeroSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  const handleHeroTimeUpdate = (idx: number, e: React.SyntheticEvent<HTMLVideoElement>) => {
    if (idx !== heroSlideIdx) return;
    const vid = e.currentTarget;
    if (vid.duration && Number.isFinite(vid.duration) && vid.duration > 0) {
      setVideoProgress(Math.min(100, (vid.currentTime / vid.duration) * 100));
    }
  };

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 24 },
          {
            opacity: 1,
            y: 0,
            duration: 0.7,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 88%',
              once: true,
            },
          }
        );
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  // Curated 4 non-redundant pieces for the Studio Selection grid
  const curatedIds = [
    'fatsly-debardeur-noir',
    'fatsly-belier',
    'fatsly-scorpion',
    'fatsly-cap-00',
  ];
  const curatedSelection = curatedIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const activeSlide = HERO_SLIDES[heroSlideIdx];
  const activeHoodie = HOODIE_SHOWCASE_VARIANTS[activeHoodieIdx];

  const scrollSigns = (dir: 'left' | 'right') => {
    const el = signsTrackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === 'left' ? -320 : 320, behavior: 'smooth' });
  };

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsletterLoading(true);
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: newsletterEmail,
          turnstileToken: newsletterTurnstile || undefined,
        }),
      });
      if (res.ok) {
        setNewsletterDone(true);
        setNewsletterEmail('');
        toast.success('Bienvenue dans le cercle FATSLY.');
      } else {
        toast.error('Veuillez entrer un email valide.');
      }
    } catch {
      toast.error('Erreur réseau.');
    } finally {
      setNewsletterLoading(false);
    }
  };

  return (
    <div ref={rootRef} className="bg-white text-[#0A0A0A]">
      {/* 1. FULL-BLEED DUAL CAMPAIGN VIDEO HERO */}
      <section className="relative w-full h-[78vh] min-h-[540px] max-h-[820px] bg-[#0A0A0A] overflow-hidden">
        {HERO_SLIDES.map((s, idx) => {
          const isActive = idx === heroSlideIdx;
          return (
            <video
              key={s.id}
              ref={(el) => {
                videoRefs.current[idx] = el;
              }}
              src={s.videoUrl}
              poster={s.poster}
              autoPlay={idx === 0}
              muted={heroMuted}
              playsInline
              preload="auto"
              disablePictureInPicture
              onEnded={() => handleHeroVideoEnded(idx)}
              onTimeUpdate={(e) => handleHeroTimeUpdate(idx, e)}
              aria-hidden={!isActive}
              className={cn(
                'absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-700 ease-out z-0',
                isActive ? 'opacity-100' : 'opacity-0 pointer-events-none'
              )}
            />
          );
        })}

        {/* Measured studio gradient scrim for crisp legibility over motion video */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/20 pointer-events-none z-[1]" />

        {/* Top-Right Video Progress Switcher, Mute & Play/Pause Controls */}
        <div className="absolute top-4 right-4 sm:top-8 sm:right-10 z-20 flex items-center gap-3">
          <div className="flex items-center gap-2 shrink-0" role="tablist" aria-label="Vidéos de campagne">
            {HERO_SLIDES.map((s, idx) => {
              const isActive = heroSlideIdx === idx;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleSelectHeroSlide(idx)}
                  aria-label={locale === 'fr' ? `Lire ${s.labelFr}` : `Play ${s.labelEn}`}
                  className="relative h-5 flex items-center cursor-pointer group shrink-0"
                >
                  <span
                    className={cn(
                      'relative block h-1 overflow-hidden bg-white/35 transition-all',
                      isActive ? 'w-12 sm:w-14' : 'w-6 sm:w-7 group-hover:bg-white/60'
                    )}
                  >
                    <span
                      className="absolute inset-y-0 left-0 bg-white transition-[width] duration-150 ease-linear"
                      style={{
                        width: isActive ? `${videoProgress}%` : idx < heroSlideIdx ? '100%' : '0%',
                      }}
                    />
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setHeroMuted((m) => !m)}
              aria-label={heroMuted ? 'Activer le son' : 'Couper le son'}
              className="h-9 w-9 sm:h-10 sm:w-10 shrink-0 bg-black/50 hover:bg-black/75 backdrop-blur-sm text-white border border-white/25 flex items-center justify-center transition-colors cursor-pointer"
            >
              {heroMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setHeroPlaying((p) => !p)}
              aria-label={heroPlaying ? 'Mettre en pause la vidéo' : 'Lire la vidéo'}
              className="h-9 w-9 sm:h-10 sm:w-10 shrink-0 bg-black/50 hover:bg-black/75 backdrop-blur-sm text-white border border-white/25 flex items-center justify-center transition-colors cursor-pointer"
            >
              {heroPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Lower-Left Editorial Boxed Copy & Clear Action CTAs */}
        <div className="relative z-10 h-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 pb-10 sm:pb-14 flex flex-col justify-end items-start">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSlide.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-3 max-w-2xl"
            >
            <span className="inline-block bg-[#E10600] text-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.2em]">
              {locale === 'fr' ? activeSlide.kickerFr : activeSlide.kickerEn}
            </span>

            <div>
              <h1 className="inline-block bg-white text-[#0A0A0A] px-3.5 py-1.5 font-display text-3xl sm:text-5xl lg:text-6xl font-extrabold uppercase leading-[1.02] tracking-tight">
                {locale === 'fr' ? activeSlide.headlineFr : activeSlide.headlineEn}
              </h1>
            </div>

            <div>
              <p className="inline-block bg-white/95 text-[#0A0A0A] px-3.5 py-1.5 text-sm sm:text-base font-medium leading-snug">
                {locale === 'fr' ? activeSlide.subFr : activeSlide.subEn}
              </p>
            </div>
            </motion.div>
          </AnimatePresence>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <Link
              href="/collection?category=sweats"
              className="inline-flex items-center gap-3 bg-white text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white px-5 py-3 text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0"
            >
              <span>{locale === 'fr' ? 'Nouvelle Capsule' : 'New Capsule'}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/collection?gender=homme"
              className="inline-flex items-center gap-2.5 bg-white text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white px-5 py-3 text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0"
            >
              <span>{t.nav.men}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/collection?gender=femme"
              className="inline-flex items-center gap-2.5 bg-white text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white px-5 py-3 text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0"
            >
              <span>{t.nav.women}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 2. MARQUEE STUDIO */}
      <div className="bg-[#0A0A0A] text-white py-3 border-b border-neutral-800 overflow-hidden">
        <div className="animate-fatsly-marquee">
          {Array.from({ length: 8 }).map((_, i) => (
            <span
              key={i}
              className="font-display text-xs font-bold uppercase tracking-[0.26em] mx-8 whitespace-nowrap"
            >
              FATSLY · TWELVE SIGNS · ONE IDENTITY
            </span>
          ))}
        </div>
      </div>

      {/* 3. ÉTAPE 1 — NAVIGATEUR CLAIR PAR CATÉGORIE ("OÙ ALLER ?") */}
      <section data-reveal className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-14 lg:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">
              01 · Explorer par coupe
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold uppercase tracking-tight mt-1">
              Le vestiaire FATSLY
            </h2>
          </div>
          <Link
            href="/collection"
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0A0A0A] hover:text-[#E10600] transition-colors whitespace-nowrap shrink-0"
          >
            <span>Tout le catalogue</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {CATEGORY_TILES.map((cat) => (
            <Link
              key={cat.href}
              href={cat.href}
              className="group block border border-neutral-200 hover:border-[#0A0A0A] bg-white transition-colors"
            >
              <div className="relative aspect-[4/5] w-full bg-[#F7F7F7] p-4 overflow-hidden">
                <div className="relative w-full h-full">
                  <Image
                    src={cat.image}
                    alt={locale === 'fr' ? cat.titleFr : cat.titleEn}
                    fill
                    sizes="(max-width: 768px) 50vw, 25vw"
                    referrerPolicy="no-referrer"
                    className="object-contain object-center mix-blend-multiply transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
              </div>
              <div className="p-4 flex items-center justify-between gap-2 border-t border-neutral-100">
                <div className="min-w-0">
                  <h3 className="font-display text-sm sm:text-base font-extrabold uppercase truncate">
                    {locale === 'fr' ? cat.titleFr : cat.titleEn}
                  </h3>
                  <p className="text-[11px] text-neutral-500 mt-0.5 truncate">
                    {locale === 'fr' ? cat.metaFr : cat.metaEn}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. ÉTAPE 2 — NOUVELLE CAPSULE INTERACTIVE : CAPUCHE ZIPPÉE 5+ COLORIS */}
      <section
        data-reveal
        className="bg-[#F7F7F7] border-y border-neutral-200 py-14 lg:py-24"
      >
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Interactive Hoodie Photo + 3D 360° Preview */}
          <div className="lg:col-span-6 bg-white border border-neutral-200 aspect-[4/5] relative flex flex-col overflow-hidden">
            {/* Top Bar Switcher: Studio Photo vs Interactive 3D */}
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-neutral-200 bg-white z-20">
              <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 truncate">
                Capsule Capuches · {activeHoodie.labelFr}
              </span>
              <div className="inline-flex border border-neutral-200 bg-[#F7F7F7] p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setHoodieViewMode('photo')}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer',
                    hoodieViewMode === 'photo'
                      ? 'bg-[#0A0A0A] text-white'
                      : 'text-neutral-600 hover:text-[#0A0A0A]'
                  )}
                >
                  <ImageIcon className="h-3 w-3" />
                  <span>Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setHoodieViewMode('3d')}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer',
                    hoodieViewMode === '3d'
                      ? 'bg-[#0A0A0A] text-white'
                      : 'text-neutral-600 hover:text-[#0A0A0A]'
                  )}
                >
                  <Box className="h-3 w-3" />
                  <span>3D 360°</span>
                </button>
              </div>
            </div>

            <div className="relative flex-1 w-full bg-[#F7F7F7] overflow-hidden">
              {hoodieViewMode === '3d' ? (
                <Hoodie3DViewer
                  key={HOODIE_3D_MODEL_URL}
                  modelUrl={HOODIE_3D_MODEL_URL}
                  alt="Capuche Zippée FATSLY 3D Interactive"
                  locale={locale}
                />
              ) : (
                <div className="relative w-full h-full bg-white p-6 sm:p-10 flex items-center justify-center">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeHoodie.key}
                      initial={{ opacity: 0, scale: 0.97 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.98 }}
                      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                      className="relative w-full h-full"
                    >
                      <Image
                        src={activeHoodie.image}
                        alt={`Capuche Zippée FATSLY — ${activeHoodie.labelFr}`}
                        fill
                        sizes="(max-width: 1024px) 100vw, 50vw"
                        referrerPolicy="no-referrer"
                        className="object-contain object-center"
                      />
                    </motion.div>
                  </AnimatePresence>
                </div>
              )}
            </div>
          </div>

          {/* Interactive Color & Spec Controller */}
          <div className="lg:col-span-6 space-y-7">
            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E10600]">
                02 · Nouvelle Collection Capuche Zippée
              </p>
              <h2 className="font-display text-3xl sm:text-5xl font-extrabold uppercase leading-[0.98] tracking-tight text-balance">
                Capuche Zippée Gémeaux 01
              </h2>
              <p className="text-xl font-bold tabular-nums">
                {formatPrice(48000, currency)}
              </p>
              <p className="text-sm sm:text-base text-neutral-600 leading-relaxed max-w-xl">
                Coupes raglan structurées en molleton lourd 460g/m², fermeture zip métal intégrale
                et bandes tissées sur les manches. Glissez la pièce en mode 3D 360° ou changez de
                coloris ci-dessous.
              </p>
            </div>

            {/* Color Swatch Selector */}
            <div className="space-y-3 pt-2 border-t border-neutral-200">
              <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                Coloris sélectionné :{' '}
                <span className="text-[#0A0A0A]">
                  {locale === 'fr' ? activeHoodie.labelFr : activeHoodie.labelEn}
                </span>
              </p>
              <div className="flex flex-wrap gap-2.5">
                {HOODIE_SHOWCASE_VARIANTS.map((variant, idx) => {
                  const selected = idx === activeHoodieIdx;
                  return (
                    <button
                      key={variant.key}
                      type="button"
                      onClick={() => {
                        setActiveHoodieIdx(idx);
                        setHoodieViewMode('photo');
                      }}
                      className={cn(
                        'inline-flex items-center gap-2.5 px-3.5 py-2 border text-xs font-bold uppercase tracking-wider transition-all cursor-pointer',
                        selected
                          ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                          : 'bg-white text-[#0A0A0A] border-neutral-300 hover:border-[#0A0A0A]'
                      )}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-neutral-400 shrink-0"
                        style={{ backgroundColor: variant.hex }}
                      />
                      <span>
                        {locale === 'fr' ? variant.labelFr.split(' ')[0] : variant.labelEn}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Button
                type="button"
                variant={hoodieViewMode === '3d' ? 'accent' : 'default'}
                size="lg"
                onClick={() => setHoodieViewMode((m) => (m === '3d' ? 'photo' : '3d'))}
              >
                <Box className="h-4 w-4" />
                <span>
                  {hoodieViewMode === '3d'
                    ? locale === 'fr'
                      ? 'Voir la photo studio'
                      : 'View Studio Photo'
                    : locale === 'fr'
                      ? 'Manipuler en 3D (360°)'
                      : 'Inspect in 3D (360°)'}
                </span>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href={`/produit/${activeHoodie.slug}`}>
                  <span>{locale === 'fr' ? 'Voir ce coloris' : 'View Colorway'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. ÉTAPE 3 — CARROUSEL DES 12 SIGNES */}
      <section data-reveal className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-14 lg:py-20">
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#1F4FD8]">
              03 · Archive Zodiacale 01—12
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold uppercase tracking-tight mt-1">
              Trouve ton signe
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => scrollSigns('left')}
              aria-label="Signes précédents"
              className="h-10 w-10 border border-neutral-300 bg-white flex items-center justify-center hover:border-[#0A0A0A] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => scrollSigns('right')}
              aria-label="Signes suivants"
              className="h-10 w-10 border border-neutral-300 bg-white flex items-center justify-center hover:border-[#0A0A0A] transition-colors cursor-pointer"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          ref={signsTrackRef}
          className="flex gap-4 overflow-x-auto no-scrollbar pb-2 snap-x snap-mandatory"
        >
          {ZODIAC_SIGNS.map((sign) => (
            <Link
              key={sign.slug}
              href={`/signes/${sign.slug}`}
              className="group snap-start shrink-0 w-[210px] sm:w-[240px] bg-white border border-neutral-200 hover:border-[#0A0A0A] p-5 flex flex-col justify-between min-h-[240px] transition-all duration-200 hover:-translate-y-0.5"
            >
              <div className="flex items-start justify-between">
                <span className="font-mono text-xs font-bold text-neutral-400 tabular-nums">
                  {sign.number}
                </span>
                <span
                  className="text-2xl leading-none transition-transform duration-300 group-hover:scale-110"
                  style={{ color: sign.accentColor }}
                  aria-hidden="true"
                >
                  {sign.symbol}
                </span>
              </div>

              <div className="my-5">
                <h3 className="font-display text-xl font-extrabold uppercase tracking-tight">
                  {locale === 'fr' ? sign.nameFr : sign.nameEn}
                </h3>
                <p className="text-xs text-neutral-500 mt-1">
                  {locale === 'fr' ? sign.datesFr : sign.datesEn}
                </p>
              </div>

              <div className="pt-3 border-t border-neutral-100 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
                <span>{locale === 'fr' ? sign.elementFr : sign.elementEn}</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 6. ÉTAPE 4 — UNE SEULE SÉLECTION STUDIO (4 PIÈCES DISTINCTES, ZÉRO REDONDANCE) */}
      <section data-reveal className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 pb-16 lg:pb-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-200 mb-8">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">
              04 · Essentiels Studio
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold uppercase tracking-tight mt-1">
              Pièces emblématiques
            </h2>
          </div>
          <Link
            href="/collection"
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0A0A0A] hover:underline whitespace-nowrap shrink-0"
          >
            <span>Voir les {products.length} articles</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {curatedSelection.map((product, idx) => (
            <ProductCard key={product.id} product={product} priority={idx === 0} />
          ))}
        </div>
      </section>

      {/* 6B. SHOWROOM ABIDJAN & CARTE GOOGLE MAPS */}
      <section className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 pb-16 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center border-t border-neutral-200 pt-14">
          <div className="lg:col-span-5 space-y-5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E10600]">
                05 · Showroom & Point de retrait
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold uppercase tracking-tight mt-1">
                FATSLY Studio Abidjan
              </h2>
            </div>

            <p className="text-sm text-neutral-600 leading-relaxed">
              Retirez vos pièces directement à notre atelier de Cocody Riviera ou pointez votre
              adresse exacte sur Google Maps lors de la commande pour une livraison express 24–48h.
            </p>

            <div className="p-4 bg-[#F7F7F7] border border-neutral-200 space-y-2 text-xs">
              <p className="font-bold uppercase tracking-wider flex items-center gap-2 text-[#0A0A0A]">
                <MapPin className="h-4 w-4 text-[#E10600]" />
                <span>Cocody Riviera, Abidjan, Côte d’Ivoire</span>
              </p>
              <p className="text-neutral-600">Lun – Sam : 09h30 – 19h00 · Livraison CI & diaspora</p>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <Button asChild size="lg">
                <Link href="/contact">Voir le studio & contacter</Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/collection">Explorer le drop</Link>
              </Button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <StudioShowroomMap />
          </div>
        </div>
      </section>

      {/* 7. POURQUOI FATSLY + NEWSLETTER DROP */}
      <section data-reveal className="bg-[#0A0A0A] text-white py-16 lg:py-20">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 space-y-14">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-3">
              <Shirt className="h-6 w-6 text-white" strokeWidth={1.5} />
              <h3 className="font-display text-lg font-bold uppercase">
                Coton 280g & Molleton 460g
              </h3>
              <p className="text-sm text-neutral-400 leading-relaxed">
                Un jersey peigné dense et un molleton structuré qui conservent leur tenue lavage
                après lavage.
              </p>
            </div>

            <div className="space-y-3">
              <Layers className="h-6 w-6 text-[#E10600]" strokeWidth={1.5} />
              <h3 className="font-display text-lg font-bold uppercase">
                Coupe Oversize Maîtrisée
              </h3>
              <p className="text-sm text-neutral-400 leading-relaxed">
                Épaules tombantes, cols côtelés épais et manches raglan pensés pour un tombé net.
              </p>
            </div>

            <div className="space-y-3">
              <ShieldCheck className="h-6 w-6 text-[#1F4FD8]" strokeWidth={1.5} />
              <h3 className="font-display text-lg font-bold uppercase">
                Paiement Mobile Money & Livraison CI
              </h3>
              <p className="text-sm text-neutral-400 leading-relaxed">
                Wave, Orange Money, MTN, Moov, carte bancaire ou paiement à la livraison avec suivi
                en temps réel.
              </p>
            </div>
          </div>

          <div className="border-t border-neutral-800 pt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-400">
                Alertes Drops · @fatsly.official
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-tight">
                Accès prioritaire au prochain drop.
              </h2>
            </div>

            <div className="lg:col-span-6">
              {newsletterDone ? (
                <div className="flex items-center gap-3 p-4 bg-neutral-900 border border-neutral-800 text-sm font-semibold">
                  <Check className="h-5 w-5 text-[#1F4FD8]" />
                  <span>Vous êtes inscrit aux alertes FATSLY.</span>
                </div>
              ) : (
                <form onSubmit={handleNewsletter} className="space-y-3">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <Input
                      type="email"
                      required
                      value={newsletterEmail}
                      onChange={(e) => setNewsletterEmail(e.target.value)}
                      placeholder="Votre adresse email"
                      className="h-12 flex-1 bg-neutral-900 border-neutral-700 text-white placeholder:text-neutral-500"
                    />
                    <Button
                      type="submit"
                      disabled={newsletterLoading}
                      size="lg"
                      className="h-12 bg-white text-[#0A0A0A] hover:bg-neutral-200"
                    >
                      {newsletterLoading ? 'Envoi...' : 'S’inscrire'}
                    </Button>
                  </div>
                  <TurnstileWidget onToken={setNewsletterTurnstile} compact />
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
