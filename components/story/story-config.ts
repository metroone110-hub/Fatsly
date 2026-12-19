export type StoryColorwayKey = 'noir' | 'blanc' | 'vert' | 'marron' | 'rose' | 'creme';

export interface StoryColorway {
  key: StoryColorwayKey;
  labelFr: string;
  labelEn: string;
  swatchHex: string;
  garmentTint: string;
  garmentEmissive: string;
  garmentEmissiveStrength: number;
  stageBg: string;
  inkHex: string;
  mutedInkHex: string;
  borderHex: string;
  particleHex: string;
  isLight: boolean;
  slug: string;
  fallbackImage: string;
}

export const STORY_COLORWAYS: StoryColorway[] = [
  {
    key: 'noir',
    labelFr: 'Noir',
    labelEn: 'Black',
    swatchHex: '#0A0A0A',
    garmentTint: '#26262b',
    garmentEmissive: '#08080a',
    garmentEmissiveStrength: 0.08,
    stageBg: '#0A0A0A',
    inkHex: '#FFFFFF',
    mutedInkHex: 'rgba(255,255,255,0.68)',
    borderHex: 'rgba(255,255,255,0.18)',
    particleHex: '#FFFFFF',
    isLight: false,
    slug: 'capuche-zippee-noir',
    fallbackImage: '/assets/products/hoodie-noir.jpg',
  },
  {
    key: 'blanc',
    labelFr: 'Blanc',
    labelEn: 'White',
    swatchHex: '#F5F5F3',
    garmentTint: '#f2f2ee',
    garmentEmissive: '#d8d8d2',
    garmentEmissiveStrength: 0.16,
    stageBg: '#F4F4F1',
    inkHex: '#0A0A0A',
    mutedInkHex: 'rgba(10,10,10,0.62)',
    borderHex: 'rgba(10,10,10,0.16)',
    particleHex: '#0A0A0A',
    isLight: true,
    slug: 'capuche-zippee-blanc',
    fallbackImage: '/assets/products/hoodie-blanc.png',
  },
  {
    key: 'vert',
    labelFr: 'Vert',
    labelEn: 'Green',
    swatchHex: '#23543E',
    garmentTint: '#3f8a68',
    garmentEmissive: '#123324',
    garmentEmissiveStrength: 0.22,
    stageBg: '#0E241A',
    inkHex: '#F4F7F5',
    mutedInkHex: 'rgba(244,247,245,0.72)',
    borderHex: 'rgba(244,247,245,0.2)',
    particleHex: '#B6E0CA',
    isLight: false,
    slug: 'capuche-zippee-vert',
    fallbackImage: '/assets/products/hoodie-vert.png',
  },
  {
    key: 'marron',
    labelFr: 'Marron',
    labelEn: 'Brown',
    swatchHex: '#6B422E',
    garmentTint: '#a66a4b',
    garmentEmissive: '#2c170d',
    garmentEmissiveStrength: 0.22,
    stageBg: '#1F130D',
    inkHex: '#FAF4EE',
    mutedInkHex: 'rgba(250,244,238,0.72)',
    borderHex: 'rgba(250,244,238,0.2)',
    particleHex: '#E8CBB8',
    isLight: false,
    slug: 'capuche-zippee-marron',
    fallbackImage: '/assets/products/hoodie-marron.png',
  },
  {
    key: 'rose',
    labelFr: 'Rose',
    labelEn: 'Rose',
    swatchHex: '#E89EB0',
    garmentTint: '#f2b8c7',
    garmentEmissive: '#783447',
    garmentEmissiveStrength: 0.14,
    stageBg: '#F4E5E9',
    inkHex: '#180E12',
    mutedInkHex: 'rgba(24,14,18,0.65)',
    borderHex: 'rgba(24,14,18,0.16)',
    particleHex: '#8E3550',
    isLight: true,
    slug: 'capuche-zippee-rose',
    fallbackImage: '/assets/products/hoodie-rose.png',
  },
  {
    key: 'creme',
    labelFr: 'Crème',
    labelEn: 'Cream',
    swatchHex: '#EAE0D0',
    garmentTint: '#efe5d4',
    garmentEmissive: '#8f826c',
    garmentEmissiveStrength: 0.12,
    stageBg: '#F2ECE1',
    inkHex: '#1A1610',
    mutedInkHex: 'rgba(26,22,16,0.65)',
    borderHex: 'rgba(26,22,16,0.16)',
    particleHex: '#5D5242',
    isLight: true,
    slug: 'capuche-zippee-creme',
    fallbackImage: '/assets/products/hoodie-creme.png',
  },
];

export const STORY_CHAPTERS = [
  { id: 'hero', num: '01', labelFr: 'Héro', labelEn: 'Hero' },
  { id: 'born', num: '02', labelFr: 'Origine', labelEn: 'Origin' },
  { id: 'craft', num: '03', labelFr: 'Matière', labelEn: 'Craft' },
  { id: 'zip', num: '04', labelFr: 'Intérieur', labelEn: 'Reveal' },
  { id: 'signs', num: '05', labelFr: '12 Signes', labelEn: '12 Signs' },
  { id: 'colors', num: '06', labelFr: 'Coloris', labelEn: 'Colors' },
  { id: 'buy', num: '07', labelFr: 'Collection', labelEn: 'Shop' },
] as const;

export interface StoryPose {
  x: number;
  y: number;
  z: number;
  rotY: number;
  rotX: number;
  scale: number;
  zipOpen: number;
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function sampleStoryPose(
  progress: number,
  elapsedSec: number,
  isMobile: boolean,
  reducedMotion: boolean
): StoryPose {
  const p = Math.max(0, Math.min(1, progress));
  const idleDrift = reducedMotion ? 0 : Math.sin(elapsedSec * 0.45) * 0.12;
  const idleBob = reducedMotion ? 0 : Math.sin(elapsedSec * 0.9) * 0.045;

  // Chapter keyframes along normalized scroll progress [0..1]
  // 0.00 -> Hero
  // 0.17 -> Born under a sign (glides right on desktop, lifts on mobile)
  // 0.34 -> Nothing to hide (zoomed in close for specs)
  // 0.50 -> Open your sign (dead-center front, zipper opens 0 -> 1)
  // 0.67 -> Twelve signs orbital ring
  // 0.84 -> Coloris showcase (3/4 editorial)
  // 1.00 -> CTA finale

  const s1 = smoothstep(0.06, 0.19, p); // hero -> born
  const s2 = smoothstep(0.24, 0.36, p); // born -> craft zoom
  const s3 = smoothstep(0.41, 0.51, p); // craft -> zip open
  const s4 = smoothstep(0.59, 0.69, p); // zip -> 12 signs ring
  const s5 = smoothstep(0.75, 0.85, p); // ring -> colorways
  const s6 = smoothstep(0.9, 0.98, p); // colorways -> CTA

  const baseScale = isMobile ? 0.72 : 1.02;

  let x = 0;
  let y = isMobile ? 0.12 : -0.02;
  let z = 0;
  let rotY = (reducedMotion ? 0 : elapsedSec * 0.22) * (1 - s1);
  let rotX = 0.04;
  let scale = baseScale;

  // Born under a sign: slide right (desktop) / lift up (mobile)
  x = lerp(x, isMobile ? 0 : 0.88, s1);
  y = lerp(y, isMobile ? 0.42 : 0.02, s1);
  rotY = lerp(rotY, -0.52 + idleDrift, s1);
  rotX = lerp(rotX, 0.06, s1);
  scale = lerp(scale, isMobile ? 0.62 : 0.98, s1);

  // Craft zoom: re-center, dramatic zoom for callout leader lines
  x = lerp(x, 0, s2);
  y = lerp(y, isMobile ? 0.12 : -0.08, s2);
  z = lerp(z, isMobile ? 0.35 : 0.62, s2);
  rotY = lerp(rotY, 0.16 + idleDrift * 0.5, s2);
  rotX = lerp(rotX, -0.05, s2);
  scale = lerp(scale, isMobile ? 0.84 : 1.18, s2);

  // Open your sign: straight front lock, slightly zoomed to show inner crest
  x = lerp(x, 0, s3);
  y = lerp(y, isMobile ? 0.18 : -0.02, s3);
  z = lerp(z, isMobile ? 0.28 : 0.45, s3);
  rotY = lerp(rotY, idleDrift * 0.35, s3);
  rotX = lerp(rotX, 0.02, s3);
  scale = lerp(scale, isMobile ? 0.78 : 1.1, s3);

  // Twelve signs ring: pull back so the orbital ring frames the hoodie
  x = lerp(x, 0, s4);
  y = lerp(y, isMobile ? 0.08 : 0.0, s4);
  z = lerp(z, 0, s4);
  rotY = lerp(rotY, 0.35 + (reducedMotion ? 0 : elapsedSec * 0.16), s4);
  rotX = lerp(rotX, 0.05, s4);
  scale = lerp(scale, isMobile ? 0.58 : 0.82, s4);

  // Coloris showcase: sculptural 3/4 turn
  x = lerp(x, isMobile ? 0 : -0.18, s5);
  y = lerp(y, isMobile ? 0.28 : 0.06, s5);
  z = lerp(z, isMobile ? 0.05 : 0.15, s5);
  rotY = lerp(rotY, -0.45 + idleDrift * 0.8, s5);
  rotX = lerp(rotX, 0.03, s5);
  scale = lerp(scale, isMobile ? 0.66 : 0.96, s5);

  // CTA finale: poised above bottom action bar
  x = lerp(x, 0, s6);
  y = lerp(y, isMobile ? 0.42 : 0.24, s6);
  z = lerp(z, 0, s6);
  rotY = lerp(rotY, 0.18 + (reducedMotion ? 0 : elapsedSec * 0.2), s6);
  rotX = lerp(rotX, -0.02, s6);
  scale = lerp(scale, isMobile ? 0.58 : 0.84, s6);

  // Zip opens progressively across section 4 and gently closes as user enters section 5
  const zipOpenIn = smoothstep(0.41, 0.535, p);
  const zipCloseOut = 1 - smoothstep(0.585, 0.65, p);
  const zipOpen = Math.max(0, Math.min(1, zipOpenIn * zipCloseOut));

  return {
    x,
    y: y + idleBob,
    z,
    rotY,
    rotX,
    scale,
    zipOpen,
  };
}

export function getActiveChapterIndex(progress: number): number {
  if (progress < 0.11) return 0;
  if (progress < 0.27) return 1;
  if (progress < 0.43) return 2;
  if (progress < 0.59) return 3;
  if (progress < 0.75) return 4;
  if (progress < 0.9) return 5;
  return 6;
}
