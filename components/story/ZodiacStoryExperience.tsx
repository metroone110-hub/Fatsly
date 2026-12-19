'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { AnimatePresence, motion, useMotionValue, useSpring } from 'motion/react';
import { ArrowDown, ArrowRight, Compass, Move3d } from 'lucide-react';
import { useStore } from '@/lib/store-context';
import { ZODIAC_SIGNS } from '@/lib/zodiac-data';
import type { ZodiacSign } from '@/lib/types';
import { cn } from '@/lib/utils';
import { StoryStage3D, type StoryStageState } from './StoryStage3D';
import {
  STORY_CHAPTERS,
  STORY_COLORWAYS,
  getActiveChapterIndex,
  type StoryColorway,
} from './story-config';

const PARALLAX_GLYPHS = [
  { symbol: '♈', left: '8%', top: '18%', depth: -90, size: 'text-5xl sm:text-7xl', blur: 'blur-[1px]', opacity: 0.22 },
  { symbol: '♊', left: '86%', top: '24%', depth: 120, size: 'text-6xl sm:text-8xl', blur: 'blur-[3px]', opacity: 0.16 },
  { symbol: '♏', left: '14%', top: '76%', depth: 140, size: 'text-6xl sm:text-8xl', blur: 'blur-[2px]', opacity: 0.18 },
  { symbol: '♌', left: '80%', top: '72%', depth: -70, size: 'text-4xl sm:text-6xl', blur: 'blur-none', opacity: 0.26 },
  { symbol: '♒', left: '46%', top: '16%', depth: -110, size: 'text-4xl sm:text-5xl', blur: 'blur-[1px]', opacity: 0.14 },
  { symbol: '♎', left: '54%', top: '82%', depth: 85, size: 'text-5xl sm:text-6xl', blur: 'blur-[2px]', opacity: 0.18 },
];

function AnimatedCounter({
  value,
  suffix = '',
  active,
}: {
  value: number;
  suffix?: string;
  active: boolean;
}) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const duration = 900;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(value * eased));
      if (t < 1) {
        raf = window.requestAnimationFrame(tick);
      }
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [value, active]);

  return (
    <span className="tabular-nums">
      {display}
      {suffix}
    </span>
  );
}

function MagneticButton({
  href,
  children,
  className,
  style,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 220, damping: 18, mass: 0.4 });
  const springY = useSpring(y, { stiffness: 220, damping: 18, mass: 0.4 });

  const onMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (e.pointerType !== 'mouse' || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const relX = e.clientX - (rect.left + rect.width / 2);
    const relY = e.clientY - (rect.top + rect.height / 2);
    x.set(relX * 0.28);
    y.set(relY * 0.28);
  };

  const onLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.a
      ref={ref}
      href={href}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      style={{ x: springX, y: springY, ...style }}
      className={className}
    >
      {children}
    </motion.a>
  );
}

export function ZodiacStoryExperience() {
  const { locale } = useStore();
  const trackRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<(HTMLElement | null)[]>([]);

  const [reducedMotion, setReducedMotion] = useState(false);
  const [loadProgress, setLoadProgress] = useState(8);
  const [sceneReady, setSceneReady] = useState(false);
  const [loaderDismissed, setLoaderDismissed] = useState(false);

  const [activeChapter, setActiveChapter] = useState(0);
  const [progressUi, setProgressUi] = useState(0);
  const [zipReadout, setZipReadout] = useState(0);
  const [ringAngle, setRingAngle] = useState(0);
  const [craftActivated, setCraftActivated] = useState(false);
  const [inFooterZone, setInFooterZone] = useState(false);

  const [activeSign, setActiveSign] = useState<ZodiacSign>(ZODIAC_SIGNS[2]); // Gémeaux default (matches GLB hoodie)
  const [activeColorway, setActiveColorway] = useState<StoryColorway>(STORY_COLORWAYS[0]); // Noir default

  // Shared mutable ref read at 60fps by Three.js with zero React re-renders
  const stageStateRef = useRef<StoryStageState>({
    progress: 0,
    scrollVelocity: 0,
    activeColorway: STORY_COLORWAYS[0],
    activeSign: ZODIAC_SIGNS[2],
    reducedMotion: false,
  });

  useEffect(() => {
    stageStateRef.current.activeColorway = activeColorway;
  }, [activeColorway]);

  useEffect(() => {
    stageStateRef.current.activeSign = activeSign;
  }, [activeSign]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      setReducedMotion(mq.matches);
      stageStateRef.current.reducedMotion = mq.matches;
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  // Dismiss branded FATSLY loader shortly after GLB is ready (or max 2.8s safety cap)
  useEffect(() => {
    if (sceneReady) {
      const t = window.setTimeout(() => setLoaderDismissed(true), 240);
      return () => window.clearTimeout(t);
    }
    const safety = window.setTimeout(() => setLoaderDismissed(true), 2800);
    return () => window.clearTimeout(safety);
  }, [sceneReady]);

  const handleLoadProgress = useCallback((pct: number) => {
    setLoadProgress((prev) => Math.max(prev, pct));
  }, []);

  const handleSceneReady = useCallback(() => {
    setLoadProgress(100);
    setSceneReady(true);
  }, []);

  // Scroll tracking feeding Three.js ref continuously + throttled UI updates
  useEffect(() => {
    let raf = 0;
    let lastScrollY = window.scrollY;
    let lastChapter = -1;
    let lastZipPct = -1;
    let lastProgressBucket = -1;
    let lastInFooter = false;

    const update = () => {
      const track = trackRef.current;
      if (!track) return;

      const rect = track.getBoundingClientRect();
      const totalScrollable = Math.max(1, track.offsetHeight - window.innerHeight);
      const rawScrolled = Math.max(0, -rect.top);
      const p = Math.max(0, Math.min(1, rawScrolled / totalScrollable));

      const velocity = window.scrollY - lastScrollY;
      lastScrollY = window.scrollY;

      stageStateRef.current.progress = p;
      stageStateRef.current.scrollVelocity = velocity;

      // Hide fixed 3D stage smoothly once user enters Footer below story track
      const enteringFooter = rect.bottom < window.innerHeight * 0.28;
      if (enteringFooter !== lastInFooter) {
        lastInFooter = enteringFooter;
        setInFooterZone(enteringFooter);
      }

      const chapter = getActiveChapterIndex(p);
      if (chapter !== lastChapter) {
        lastChapter = chapter;
        setActiveChapter(chapter);
        if (chapter >= 2) {
          setCraftActivated(true);
        }
      }

      // Compute zip percentage (0 -> 100 across section 4)
      const zipIn = Math.max(0, Math.min(1, (p - 0.41) / 0.125));
      const zipPct = Math.round(zipIn * 100);
      if (zipPct !== lastZipPct) {
        lastZipPct = zipPct;
        setZipReadout(zipPct);
      }

      const bucket = Math.round(p * 120);
      if (bucket !== lastProgressBucket) {
        lastProgressBucket = bucket;
        setProgressUi(p);
      }
    };

    const onScroll = () => {
      if (!raf) {
        raf = window.requestAnimationFrame(() => {
          raf = 0;
          update();
        });
      }
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  // Gentle orbital rotation for the 12-sign ring (Section 5)
  useEffect(() => {
    if (reducedMotion || activeChapter !== 4) return;
    let raf = 0;
    let last = performance.now();
    const spin = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setRingAngle((prev) => (prev + dt * 7.5) % 360);
      raf = window.requestAnimationFrame(spin);
    };
    raf = window.requestAnimationFrame(spin);
    return () => window.cancelAnimationFrame(raf);
  }, [reducedMotion, activeChapter]);

  const jumpToChapter = (idx: number) => {
    const el = sectionRefs.current[idx];
    if (!el) return;
    el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  };

  // Pure accent color tuned for high contrast against light/dark stage backgrounds
  const effectiveAccent = useMemo(() => {
    if (activeSign.accentColor === '#0A0A0A') {
      return activeColorway.isLight ? '#0A0A0A' : '#FFFFFF';
    }
    return activeSign.accentColor;
  }, [activeSign.accentColor, activeColorway.isLight]);

  const watermarkText =
    activeChapter >= 4 && activeChapter <= 5
      ? (locale === 'fr' ? activeSign.nameFr : activeSign.nameEn).toUpperCase()
      : 'FATSLY';

  const heroSubColor = activeColorway.mutedInkHex;
  const craftLineProgress = Math.max(0, Math.min(1, (progressUi - 0.23) / 0.12));

  return (
    <div
      ref={trackRef}
      className="relative w-full transition-colors duration-700 ease-out"
      style={{
        backgroundColor: activeColorway.stageBg,
        color: activeColorway.inkHex,
      }}
    >
      {/* BRANDED FATSLY 3D LOADER */}
      <AnimatePresence>
        {!loaderDismissed && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] } }}
            className="fixed inset-0 z-[90] bg-[#0A0A0A] text-white flex flex-col items-center justify-center px-6 select-none"
          >
            <div className="flex flex-col items-center gap-6">
              <div className="relative w-16 h-16 bg-white/5 border border-white/15 overflow-hidden">
                <Image
                  src="/assets/aistudio/IMG_3140_d965a6b5.png"
                  alt="FATSLY"
                  fill
                  priority
                  sizes="64px"
                  referrerPolicy="no-referrer"
                  className="object-cover"
                />
              </div>
              <div className="text-center space-y-1">
                <p className="font-display text-2xl font-extrabold tracking-[0.28em] uppercase">
                  FATSLY
                </p>
                <p className="text-[11px] uppercase tracking-[0.24em] text-white/55">
                  {locale === 'fr' ? 'Expérience 3D · Zodiaque' : '3D Experience · Zodiac'}
                </p>
              </div>
              <div className="w-48 h-[2px] bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-white transition-[width] duration-200 ease-out"
                  style={{ width: `${Math.max(6, loadProgress)}%` }}
                />
              </div>
              <p className="text-[11px] font-mono text-white/50 tabular-nums">
                {loadProgress}%
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* GIANT WATERMARK TYPOGRAPHY BEHIND THE 3D HOODIE */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none fixed inset-0 z-[2] flex items-center justify-center overflow-hidden transition-opacity duration-500',
          inFooterZone ? 'opacity-0' : 'opacity-100'
        )}
      >
        <AnimatePresence mode="wait">
          <motion.span
            key={watermarkText}
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{
              opacity: activeColorway.isLight ? 0.065 : 0.09,
              scale: 1,
            }}
            exit={{ opacity: 0, scale: 1.04 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="font-display font-black uppercase tracking-[-0.05em] whitespace-nowrap select-none leading-none"
            style={{
              fontSize: 'clamp(5.2rem, 21vw, 22rem)',
              color:
                activeChapter === 4 && activeSign.accentColor !== '#0A0A0A'
                  ? activeSign.accentColor
                  : activeColorway.inkHex,
            }}
          >
            {watermarkText}
          </motion.span>
        </AnimatePresence>
      </div>

      {/* FIXED 3D HOODIE STAGE (STAYS CENTERED, TRANSFORMS WITH SCROLL) */}
      <div
        className={cn(
          'transition-opacity duration-500',
          inFooterZone ? 'opacity-0 pointer-events-none' : 'opacity-100'
        )}
      >
        <StoryStage3D
          stateRef={stageStateRef}
          onLoadProgress={handleLoadProgress}
          onReady={handleSceneReady}
          fallbackColorway={activeColorway}
        />
      </div>

      {/* ================================================================= */}
      {/* 01 · HERO — DARK OBSIDIAN, LINE-BY-LINE "PORTE TON SIGNE."       */}
      {/* ================================================================= */}
      <section
        ref={(el) => {
          sectionRefs.current[0] = el;
        }}
        id="story-hero"
        className="relative z-10 min-h-[100svh] flex flex-col justify-between px-5 sm:px-10 lg:px-14 pt-14 pb-24"
      >
        <div className="flex items-center justify-between pt-2">
          <span
            className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.26em]"
            style={{ color: heroSubColor }}
          >
            Drop 01 · Collection Zodiaque
          </span>
          <span
            className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em]"
            style={{ color: heroSubColor }}
          >
            <Move3d className="h-3.5 w-3.5" />
            <span>{locale === 'fr' ? 'Incliner · Défiler' : 'Tilt · Scroll'}</span>
          </span>
        </div>

        <div className="max-w-[1440px] w-full mx-auto flex flex-col items-start justify-end flex-1 pb-6 sm:pb-10">
          <h1 className="font-display font-black uppercase tracking-[-0.03em] leading-[0.94] text-[clamp(2.8rem,9.5vw,7.4rem)]">
            <motion.span
              initial={{ opacity: 0, y: 34 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
              className="block"
            >
              {locale === 'fr' ? 'PORTE' : 'WEAR'}
            </motion.span>
            <motion.span
              initial={{ opacity: 0, y: 34 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="block"
            >
              {locale === 'fr' ? 'TON' : 'YOUR'}
            </motion.span>
            <motion.span
              initial={{ opacity: 0, y: 34 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.44, ease: [0.16, 1, 0.3, 1] }}
              className="block"
              style={{ color: effectiveAccent === '#FFFFFF' ? '#E10600' : effectiveAccent }}
            >
              {locale === 'fr' ? 'SIGNE.' : 'SIGN.'}
            </motion.span>
          </h1>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.62, ease: [0.16, 1, 0.3, 1] }}
            className="mt-5 flex flex-wrap items-center gap-4"
          >
            <p
              className="max-w-xs text-xs sm:text-sm leading-relaxed"
              style={{ color: heroSubColor }}
            >
              {locale === 'fr'
                ? 'Capuche zippée 460g sculptée pour les 12 signes. Fais défiler pour explorer chaque détail.'
                : '460gsm zip hoodie sculpted for the 12 signs. Scroll to explore every detail.'}
            </p>
            <button
              type="button"
              onClick={() => jumpToChapter(1)}
              className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] border px-4 py-2.5 transition-colors cursor-pointer"
              style={{
                borderColor: activeColorway.borderHex,
                color: activeColorway.inkHex,
              }}
            >
              <span>{locale === 'fr' ? 'Découvrir' : 'Explore'}</span>
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 02 · "NÉ SOUS UN SIGNE" — HOODIE RIGHT, PARALLAX ZODIAC GLYPHS    */}
      {/* ================================================================= */}
      <section
        ref={(el) => {
          sectionRefs.current[1] = el;
        }}
        id="story-born"
        className="relative z-10 min-h-[110svh] flex items-end md:items-center px-5 sm:px-10 lg:px-14 py-24 overflow-hidden"
      >
        {/* Parallax Zodiac Symbols (foreground blurred + background sharp) */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {PARALLAX_GLYPHS.map((g, idx) => {
            const offset = reducedMotion ? 0 : (progressUi - 0.17) * g.depth * 2.2;
            return (
              <span
                key={idx}
                className={cn('absolute font-serif select-none will-change-transform', g.size, g.blur)}
                style={{
                  left: g.left,
                  top: g.top,
                  opacity: g.opacity,
                  transform: `translate3d(0, ${offset}px, 0)`,
                  color: idx % 2 === 0 ? effectiveAccent : activeColorway.inkHex,
                }}
              >
                {g.symbol}
              </span>
            );
          })}
        </div>

        <div className="max-w-[1440px] w-full mx-auto relative z-10 grid grid-cols-1 md:grid-cols-12 items-end md:items-center">
          <div className="md:col-span-6 lg:col-span-5 space-y-5 pt-[36vh] md:pt-0">
            <p
              className="text-[11px] font-bold uppercase tracking-[0.26em]"
              style={{ color: effectiveAccent }}
            >
              02 · {locale === 'fr' ? 'Origine' : 'Origin'}
            </p>
            <h2 className="font-display text-4xl sm:text-6xl font-black uppercase tracking-tight leading-[0.98]">
              {locale === 'fr' ? 'Né sous un signe.' : 'Born under a sign.'}
            </h2>
            <p
              className="text-sm sm:text-base leading-relaxed max-w-md"
              style={{ color: heroSubColor }}
            >
              {locale === 'fr'
                ? 'Chaque pièce FATSLY naît d’une constellation et d’un caractère. Numérotée de 01 à 12, pensée à Abidjan pour être portée partout comme une signature personnelle.'
                : 'Every FATSLY garment begins with a constellation and a character. Numbered 01 to 12, crafted in Abidjan to be worn anywhere as a personal signature.'}
            </p>
            <div
              className="inline-flex items-center gap-4 pt-2 border-t text-xs font-bold uppercase tracking-widest"
              style={{ borderColor: activeColorway.borderHex }}
            >
              <span className="font-serif text-xl" style={{ color: effectiveAccent }}>
                {activeSign.symbol}
              </span>
              <span>
                {activeSign.number} · {locale === 'fr' ? activeSign.nameFr : activeSign.nameEn}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 03 · "RIEN À CACHER" — ZOOM, LEADER LINES & COUNTING SPECS        */}
      {/* ================================================================= */}
      <section
        ref={(el) => {
          sectionRefs.current[2] = el;
        }}
        id="story-craft"
        className="relative z-10 min-h-[115svh] flex flex-col justify-between px-5 sm:px-10 lg:px-14 py-24"
      >
        <div className="max-w-[1440px] w-full mx-auto flex flex-col items-start gap-2 pt-4">
          <p
            className="text-[11px] font-bold uppercase tracking-[0.26em]"
            style={{ color: effectiveAccent }}
          >
            03 · {locale === 'fr' ? 'Architecture textile' : 'Fabric Architecture'}
          </p>
          <h2 className="font-display text-4xl sm:text-6xl font-black uppercase tracking-tight leading-[0.98]">
            {locale === 'fr' ? 'Rien à cacher.' : 'Nothing to hide.'}
          </h2>
        </div>

        {/* SVG Animated Leader Lines + Spec Callouts (responsive around center hoodie) */}
        <div className="max-w-[1440px] w-full mx-auto my-auto relative min-h-[420px] sm:min-h-[500px]">
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 520"
            preserveAspectRatio="none"
            className="hidden md:block absolute inset-0 w-full h-full pointer-events-none"
          >
            {/* Left top -> Capuchon */}
            <path
              d="M 270 110 L 455 110 L 535 165"
              fill="none"
              stroke={activeColorway.inkHex}
              strokeOpacity="0.45"
              strokeWidth="1.5"
              strokeDasharray="400"
              strokeDashoffset={400 - craftLineProgress * 400}
            />
            <circle cx="535" cy="165" r="4" fill={effectiveAccent} />

            {/* Right middle -> Zip */}
            <path
              d="M 920 265 L 710 265 L 610 250"
              fill="none"
              stroke={activeColorway.inkHex}
              strokeOpacity="0.45"
              strokeWidth="1.5"
              strokeDasharray="400"
              strokeDashoffset={400 - craftLineProgress * 400}
            />
            <circle cx="610" cy="250" r="4" fill={effectiveAccent} />

            {/* Left bottom -> Manches */}
            <path
              d="M 275 405 L 430 405 L 500 325"
              fill="none"
              stroke={activeColorway.inkHex}
              strokeOpacity="0.45"
              strokeWidth="1.5"
              strokeDasharray="400"
              strokeDashoffset={400 - craftLineProgress * 400}
            />
            <circle cx="500" cy="325" r="4" fill={effectiveAccent} />
          </svg>

          {/* Desktop positioned callouts / Mobile stacked cleanly underneath */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-[40vh] md:pt-0 md:contents">
            <div
              className="md:absolute md:left-0 md:top-12 md:w-64 p-4 border"
              style={{
                borderColor: activeColorway.borderHex,
                backgroundColor: activeColorway.isLight
                  ? 'rgba(255,255,255,0.72)'
                  : 'rgba(10,10,10,0.68)',
              }}
            >
              <p className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: effectiveAccent }}>
                {locale === 'fr' ? 'Capuchon structuré' : 'Structured Hood'}
              </p>
              <p className="font-display text-3xl sm:text-4xl font-black mt-1">
                <AnimatedCounter value={12} suffix={locale === 'fr' ? ' signes' : ' signs'} active={craftActivated} />
              </p>
              <p className="text-xs mt-1" style={{ color: heroSubColor }}>
                {locale === 'fr' ? 'Doublure épaisse double épaisseur.' : 'Double-layer heavyweight lining.'}
              </p>
            </div>

            <div
              className="md:absolute md:right-0 md:top-[41%] md:w-64 p-4 border"
              style={{
                borderColor: activeColorway.borderHex,
                backgroundColor: activeColorway.isLight
                  ? 'rgba(255,255,255,0.72)'
                  : 'rgba(10,10,10,0.68)',
              }}
            >
              <p className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: effectiveAccent }}>
                {locale === 'fr' ? 'Zip métal brossé' : 'Brushed Metal Zip'}
              </p>
              <p className="font-display text-3xl sm:text-4xl font-black mt-1">
                <AnimatedCounter value={460} suffix="g" active={craftActivated} />
              </p>
              <p className="text-xs mt-1" style={{ color: heroSubColor }}>
                {locale === 'fr' ? 'Molleton lourd brossé à la coupe boxy.' : 'Heavyweight brushed fleece, boxy cut.'}
              </p>
            </div>

            <div
              className="md:absolute md:left-0 md:bottom-10 md:w-64 p-4 border"
              style={{
                borderColor: activeColorway.borderHex,
                backgroundColor: activeColorway.isLight
                  ? 'rgba(255,255,255,0.72)'
                  : 'rgba(10,10,10,0.68)',
              }}
            >
              <p className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: effectiveAccent }}>
                {locale === 'fr' ? 'Manches & jersey' : 'Sleeves & Jersey'}
              </p>
              <p className="font-display text-3xl sm:text-4xl font-black mt-1">
                <AnimatedCounter value={280} suffix="g" active={craftActivated} />
              </p>
              <p className="text-xs mt-1" style={{ color: heroSubColor }}>
                {locale === 'fr' ? 'Bandes signature & coton peigné.' : 'Signature sleeve stripes & combed cotton.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 04 · "OUVRE TON SIGNE" — SCROLL-LINKED 3D ZIPPER REVEAL          */}
      {/* ================================================================= */}
      <section
        ref={(el) => {
          sectionRefs.current[3] = el;
        }}
        id="story-zip"
        className="relative z-10 min-h-[125svh] flex flex-col justify-between px-5 sm:px-10 lg:px-14 py-24"
      >
        <div className="max-w-[1440px] w-full mx-auto flex flex-col md:flex-row md:items-end justify-between gap-4 pt-6">
          <div className="space-y-2">
            <p
              className="text-[11px] font-bold uppercase tracking-[0.26em]"
              style={{ color: effectiveAccent }}
            >
              04 · {locale === 'fr' ? 'Ouverture zippée' : 'Zip Reveal'}
            </p>
            <h2 className="font-display text-4xl sm:text-6xl font-black uppercase tracking-tight leading-[0.98]">
              {locale === 'fr' ? 'Ouvre ton signe.' : 'Open your sign.'}
            </h2>
          </div>

          <div
            className="inline-flex items-center gap-4 border px-4 py-2.5 self-start"
            style={{
              borderColor: activeColorway.borderHex,
              backgroundColor: activeColorway.isLight
                ? 'rgba(255,255,255,0.75)'
                : 'rgba(10,10,10,0.72)',
            }}
          >
            <span className="text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: heroSubColor }}>
              {locale === 'fr' ? 'Ouverture Zip' : 'Zip Open'}
            </span>
            <span className="font-display text-lg font-extrabold tabular-nums w-12 text-right">
              {zipReadout}%
            </span>
          </div>
        </div>

        <div className="max-w-[1440px] w-full mx-auto mt-auto flex flex-col sm:flex-row sm:items-end justify-between gap-6 pt-[44vh] sm:pt-0">
          <div
            className="max-w-md p-5 border space-y-2"
            style={{
              borderColor: activeColorway.borderHex,
              backgroundColor: activeColorway.isLight
                ? 'rgba(255,255,255,0.8)'
                : 'rgba(10,10,10,0.74)',
            }}
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: effectiveAccent }}>
              {activeSign.number} · {locale === 'fr' ? activeSign.nameFr : activeSign.nameEn}
            </p>
            <p className="font-display text-xl sm:text-2xl font-extrabold uppercase">
              {locale === 'fr' ? activeSign.mottoFr : activeSign.mottoEn}
            </p>
            <p className="text-xs leading-relaxed" style={{ color: heroSubColor }}>
              {locale === 'fr'
                ? 'À mesure que tu défiles, le zip s’ouvre pour révéler l’écusson tissé du signe à l’intérieur.'
                : 'As you scroll, the zipper parts to unveil the woven zodiac crest inside the garment.'}
            </p>
          </div>

          <div className="w-full sm:w-56 space-y-1.5">
            <div className="h-[2px] w-full" style={{ backgroundColor: activeColorway.borderHex }}>
              <div
                className="h-full transition-[width] duration-100 ease-linear"
                style={{ width: `${zipReadout}%`, backgroundColor: effectiveAccent }}
              />
            </div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: heroSubColor }}>
              {locale === 'fr' ? 'Défile pour ouvrir' : 'Scroll to unzip'}
            </p>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 05 · "DOUZE SIGNES" — INTERACTIVE ROTATING ORBITAL RING           */}
      {/* ================================================================= */}
      <section
        ref={(el) => {
          sectionRefs.current[4] = el;
        }}
        id="story-signs"
        className="relative z-10 min-h-[120svh] flex flex-col justify-between px-5 sm:px-10 lg:px-14 py-24 overflow-hidden"
      >
        <div className="max-w-[1440px] w-full mx-auto text-center space-y-2 pt-4 relative z-20">
          <p
            className="text-[11px] font-bold uppercase tracking-[0.26em]"
            style={{ color: effectiveAccent }}
          >
            05 · {locale === 'fr' ? 'Le cercle zodiacal' : 'The Zodiac Circle'}
          </p>
          <h2 className="font-display text-4xl sm:text-6xl font-black uppercase tracking-tight">
            {locale === 'fr' ? 'Douze signes.' : 'Twelve signs.'}
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: heroSubColor }}>
            {locale === 'fr'
              ? 'Clique sur ton signe autour de la capuche.'
              : 'Click your sign orbiting the hoodie.'}
          </p>
        </div>

        {/* Interactive Orbital Ring (Desktop & Mobile responsive radius) */}
        <div className="relative mx-auto my-8 w-[310px] h-[310px] sm:w-[460px] sm:h-[460px] lg:w-[560px] lg:h-[560px] flex items-center justify-center">
          <div
            aria-hidden="true"
            className="absolute inset-4 rounded-full border border-dashed pointer-events-none"
            style={{ borderColor: activeColorway.borderHex }}
          />
          {ZODIAC_SIGNS.map((sign, idx) => {
            const angleDeg = (idx / 12) * 360 + ringAngle;
            const rad = ((angleDeg - 90) * Math.PI) / 180;
            const xPct = 50 + Math.cos(rad) * 46;
            const yPct = 50 + Math.sin(rad) * 46;
            const isSelected = sign.slug === activeSign.slug;

            return (
              <button
                key={sign.slug}
                type="button"
                onClick={() => setActiveSign(sign)}
                aria-label={`${sign.nameFr} (${sign.number})`}
                className={cn(
                  'absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center h-11 w-11 sm:h-14 sm:w-14 border transition-all duration-200 cursor-pointer z-20',
                  isSelected ? 'scale-115 shadow-lg' : 'hover:scale-110'
                )}
                style={{
                  left: `${xPct}%`,
                  top: `${yPct}%`,
                  backgroundColor: isSelected
                    ? sign.accentColor === '#0A0A0A'
                      ? activeColorway.isLight
                        ? '#0A0A0A'
                        : '#FFFFFF'
                      : sign.accentColor
                    : activeColorway.isLight
                      ? 'rgba(255,255,255,0.92)'
                      : 'rgba(12,12,14,0.88)',
                  color: isSelected
                    ? sign.accentColor === '#0A0A0A' && !activeColorway.isLight
                      ? '#0A0A0A'
                      : '#FFFFFF'
                    : activeColorway.inkHex,
                  borderColor: isSelected ? 'transparent' : activeColorway.borderHex,
                }}
              >
                <span className="font-serif text-base sm:text-lg leading-none">{sign.symbol}</span>
                <span className="text-[8px] font-bold tracking-wider mt-0.5">{sign.number}</span>
              </button>
            );
          })}
        </div>

        {/* Selected Sign Summary Bar */}
        <div className="max-w-xl w-full mx-auto relative z-20 text-center space-y-2 pb-2">
          <div className="flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em]">
            <Compass className="h-3.5 w-3.5" style={{ color: effectiveAccent }} />
            <span>
              {activeSign.number} · {locale === 'fr' ? activeSign.datesFr : activeSign.datesEn}
            </span>
          </div>
          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: heroSubColor }}>
            {locale === 'fr' ? activeSign.editorialFr : activeSign.editorialEn}
          </p>
          <div className="pt-2">
            <Link
              href={`/signes/${activeSign.slug}`}
              className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] underline underline-offset-4"
              style={{ color: activeColorway.inkHex }}
            >
              <span>
                {locale === 'fr'
                  ? `Voir la capsule ${activeSign.nameFr}`
                  : `Explore ${activeSign.nameEn} capsule`}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 06 · COLORIS — FULL-PAGE & 3D HOODIE COLOR TRANSITION             */}
      {/* ================================================================= */}
      <section
        ref={(el) => {
          sectionRefs.current[5] = el;
        }}
        id="story-colors"
        className="relative z-10 min-h-[105svh] flex flex-col justify-between px-5 sm:px-10 lg:px-14 py-24"
      >
        <div className="max-w-[1440px] w-full mx-auto grid grid-cols-1 md:grid-cols-12 items-start pt-4">
          <div className="md:col-span-5 md:col-start-8 space-y-3 pt-[36vh] md:pt-12">
            <p
              className="text-[11px] font-bold uppercase tracking-[0.26em]"
              style={{ color: effectiveAccent }}
            >
              06 · {locale === 'fr' ? 'Palette studio' : 'Studio Palette'}
            </p>
            <h2 className="font-display text-4xl sm:text-6xl font-black uppercase tracking-tight leading-[0.98]">
              {locale === 'fr' ? 'Six coloris.' : 'Six colorways.'}
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: heroSubColor }}>
              {locale === 'fr'
                ? 'Choisis une teinte : toute l’atmosphère et la capuche 3D s’adaptent instantanément.'
                : 'Pick a shade: the entire atmosphere and 3D hoodie transition smoothly.'}
            </p>
            <p className="font-display text-lg font-extrabold uppercase pt-1">
              {locale === 'fr' ? activeColorway.labelFr : activeColorway.labelEn}
            </p>
            <Link
              href={`/produit/${activeColorway.slug}`}
              className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] border px-4 py-2.5 mt-1"
              style={{
                borderColor: activeColorway.borderHex,
                color: activeColorway.inkHex,
              }}
            >
              <span>
                {locale === 'fr'
                  ? `Voir la version ${activeColorway.labelFr}`
                  : `View ${activeColorway.labelEn} edition`}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Swatch selector dock */}
        <div className="max-w-[1440px] w-full mx-auto pt-8 pb-6 flex flex-col items-center gap-4">
          <div
            className="inline-flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 border px-4 py-3"
            style={{
              borderColor: activeColorway.borderHex,
              backgroundColor: activeColorway.isLight
                ? 'rgba(255,255,255,0.85)'
                : 'rgba(10,10,10,0.82)',
            }}
          >
            {STORY_COLORWAYS.map((cw) => {
              const isActive = cw.key === activeColorway.key;
              return (
                <button
                  key={cw.key}
                  type="button"
                  onClick={() => setActiveColorway(cw)}
                  aria-label={locale === 'fr' ? `Coloris ${cw.labelFr}` : `${cw.labelEn} colorway`}
                  className={cn(
                    'flex items-center gap-2 px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider border transition-all cursor-pointer',
                    isActive ? 'scale-105' : 'opacity-75 hover:opacity-100'
                  )}
                  style={{
                    borderColor: isActive ? activeColorway.inkHex : activeColorway.borderHex,
                    color: activeColorway.inkHex,
                  }}
                >
                  <span
                    className="h-4 w-4 rounded-full border border-black/20 shrink-0"
                    style={{ backgroundColor: cw.swatchHex }}
                  />
                  <span>{locale === 'fr' ? cw.labelFr : cw.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 07 · APPEL À L'ACHAT — MAGNETIC "VOIR LA COLLECTION" CTA          */}
      {/* ================================================================= */}
      <section
        ref={(el) => {
          sectionRefs.current[6] = el;
        }}
        id="story-buy"
        className="relative z-10 min-h-[100svh] flex flex-col justify-end items-center px-5 sm:px-10 lg:px-14 pb-24 pt-24 text-center"
      >
        <div className="max-w-2xl w-full space-y-6 pt-[36vh]">
          <p
            className="text-[11px] font-bold uppercase tracking-[0.26em]"
            style={{ color: effectiveAccent }}
          >
            07 · FATSLY · Drop 01
          </p>
          <h2 className="font-display text-4xl sm:text-6xl font-black uppercase tracking-tight leading-[0.96]">
            {locale === 'fr' ? 'Prêt à porter ton signe ?' : 'Ready to wear your sign?'}
          </h2>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
            <MagneticButton
              href="/collection"
              className="inline-flex items-center gap-3 px-9 py-4 text-xs sm:text-sm font-black uppercase tracking-[0.2em] transition-opacity hover:opacity-90 cursor-pointer"
              style={{
                backgroundColor: activeColorway.isLight ? '#0A0A0A' : '#FFFFFF',
                color: activeColorway.isLight ? '#FFFFFF' : '#0A0A0A',
              }}
            >
              <span>{locale === 'fr' ? 'Voir la collection' : 'Shop the collection'}</span>
              <ArrowRight className="h-4 w-4" />
            </MagneticButton>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 pt-3 text-[11px] font-bold uppercase tracking-[0.2em]">
            <Link
              href="/collection?gender=homme"
              className="underline underline-offset-4 opacity-80 hover:opacity-100"
            >
              {locale === 'fr' ? 'Hommes' : 'Men'}
            </Link>
            <Link
              href="/collection?gender=femme"
              className="underline underline-offset-4 opacity-80 hover:opacity-100"
            >
              {locale === 'fr' ? 'Femmes' : 'Women'}
            </Link>
            <Link
              href="/signes"
              className="underline underline-offset-4 opacity-80 hover:opacity-100"
            >
              {locale === 'fr' ? 'Les 12 signes' : 'All 12 signs'}
            </Link>
          </div>
        </div>
      </section>

      {/* MINIMAL BOTTOM CHAPTER NAVIGATION RAIL (NO SIDE CLUTTER, NO PULSING DOTS) */}
      <nav
        aria-label={locale === 'fr' ? 'Chapitres de l’histoire' : 'Story chapters'}
        className={cn(
          'fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 sm:gap-2 px-3 py-1.5 border transition-opacity duration-300',
          inFooterZone ? 'opacity-0 pointer-events-none' : 'opacity-100'
        )}
        style={{
          borderColor: activeColorway.borderHex,
          backgroundColor: activeColorway.isLight
            ? 'rgba(255,255,255,0.88)'
            : 'rgba(10,10,10,0.86)',
        }}
      >
        {STORY_CHAPTERS.map((ch, idx) => {
          const isActive = idx === activeChapter;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => jumpToChapter(idx)}
              aria-label={`${ch.num} ${locale === 'fr' ? ch.labelFr : ch.labelEn}`}
              className={cn(
                'px-1.5 sm:px-2 py-1 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap',
                isActive ? 'opacity-100' : 'opacity-45 hover:opacity-80'
              )}
              style={{
                color: isActive ? effectiveAccent : activeColorway.inkHex,
              }}
            >
              <span className="sm:hidden">{ch.num}</span>
              <span className="hidden sm:inline">
                {ch.num} {locale === 'fr' ? ch.labelFr : ch.labelEn}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
