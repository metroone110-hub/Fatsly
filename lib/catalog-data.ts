import { Product } from './types';
import { ZODIAC_SIGNS } from './zodiac-data';

const CLOTHING_STOCK_ZERO = { S: 0, M: 0, L: 0, XL: 0, XXL: 0 };

// Build 12 signature Zodiac clothing pieces with strictly separated single-garment photography
const zodiacApparel: Product[] = ZODIAC_SIGNS.map((sign, index) => {
  const isLongSleeve = sign.slug === 'gemeaux' || sign.slug === 'scorpion';
  const isSweat = sign.slug === 'lion' || sign.slug === 'capricorne' || sign.slug === 'verseau';
  const isPantalon = sign.slug === 'balance';

  let category: Product['category'] = 't-shirts';
  let priceFcfa = 25000;
  let images: string[] = [];
  let visualType: Product['visualType'] = 'studio-svg';

  if (sign.slug === 'belier') {
    images = ['/assets/products/tee-belier.jpg'];
    visualType = 'photo';
  } else if (sign.slug === 'taureau') {
    images = ['/assets/products/tee-taureau.jpg'];
    visualType = 'photo';
  } else if (isLongSleeve) {
    category = 'manches-longues';
    priceFcfa = 32000;
    images =
      sign.slug === 'gemeaux'
        ? ['/assets/products/ls-gemeaux.png']
        : ['/assets/products/ls-scorpion.png'];
    visualType = 'photo';
  } else if (isSweat) {
    category = 'sweats';
    priceFcfa = 45000;
  } else if (isPantalon) {
    category = 'pantalons';
    priceFcfa = 42000;
  }

  const labelFr =
    category === 'manches-longues'
      ? `Manches Longues ${sign.nameFr}`
      : category === 'sweats'
        ? `Sweat Heavyweight ${sign.nameFr}`
        : category === 'pantalons'
          ? `Pantalon Cargo ${sign.nameFr}`
          : `T-Shirt Oversize ${sign.nameFr}`;

  const labelEn =
    category === 'manches-longues'
      ? `${sign.nameEn} Long Sleeve`
      : category === 'sweats'
        ? `${sign.nameEn} Heavyweight Hoodie`
        : category === 'pantalons'
          ? `${sign.nameEn} Cargo Pants`
          : `${sign.nameEn} Oversize Tee`;

  const gender: Product['gender'] =
    index % 3 === 0 ? 'unisexe' : index % 3 === 1 ? 'homme' : 'femme';

  const colors =
    sign.slug === 'taureau'
      ? [
          { nameFr: 'Anthracite Lavé', nameEn: 'Washed Charcoal', hex: '#2C2D30' },
          { nameFr: 'Noir Profond', nameEn: 'Deep Black', hex: '#0A0A0A' },
        ]
      : sign.slug === 'gemeaux'
        ? [
            { nameFr: 'Blanc Optique', nameEn: 'Optic White', hex: '#FFFFFF' },
            { nameFr: 'Sable Crème', nameEn: 'Cream Sand', hex: '#EAE0D0' },
          ]
        : [
            { nameFr: 'Noir Profond', nameEn: 'Deep Black', hex: '#0A0A0A' },
            { nameFr: 'Blanc Optique', nameEn: 'Optic White', hex: '#FFFFFF' },
          ];

  return {
    id: `fatsly-${sign.slug}`,
    slug: `${category}-${sign.slug}`,
    nameFr: labelFr,
    nameEn: labelEn,
    category,
    gender,
    signSlug: sign.slug,
    signNumber: sign.number,
    priceFcfa,
    descriptionFr: `${sign.editorialFr} Coupe oversize signature FATSLY avec étiquette tissée au bas du vêtement.`,
    descriptionEn: `${sign.editorialEn} Signature FATSLY oversize cut with woven hem label.`,
    fabricCareFr:
      category === 'pantalons'
        ? '100% Twill de coton épais 340g/m². Lavage à 30°C sur l’envers. Ne pas passer au sèche-linge.'
        : '100% Coton peigné premium 280g/m² (440g/m² pour les sweats). Lavage à 30°C sur l’envers.',
    fabricCareEn:
      category === 'pantalons'
        ? '100% Heavyweight cotton twill 340gsm. Machine wash 30°C inside out. Do not tumble dry.'
        : '100% Premium combed cotton 280gsm (440gsm hoodies). Machine wash 30°C inside out.',
    colors,
    images,
    visualType,
    available: false,
    sizeStock: { ...CLOTHING_STOCK_ZERO },
    featured: index < 4,
    isNew: index < 4,
    accentColor: sign.accentColor,
    reviews: [
      {
        id: `rev-${sign.slug}-1`,
        author: 'Kouamé A.',
        rating: 5,
        comment: 'Le grammage du coton est impressionnant. Coupe oversize parfaite.',
        date: '2026-11-18',
        verified: true,
      },
      {
        id: `rev-${sign.slug}-2`,
        author: 'Aminata D.',
        rating: 5,
        comment: 'Les finitions des manches et le logo brodé sont très propres.',
        date: '2026-11-29',
        verified: true,
      },
    ],
  };
});

// New Zip-Up Hoodie Collection (Noir, Blanc, Vert, Marron, Rose + Crème)
export const HOODIE_3D_MODEL_URL =
  'https://pub-48765371e5c74b95803e9a0359b5c404.r2.dev/FATSLY_GEMEAUX_ZIP_HOODIE_3D.glb';

const HOODIE_COLORWAYS = [
  {
    key: 'noir',
    nameFr: 'Noir',
    nameEn: 'Black',
    hex: '#0A0A0A',
    image: '/assets/products/hoodie-noir.jpg',
    accent: '#0A0A0A' as const,
  },
  {
    key: 'blanc',
    nameFr: 'Blanc',
    nameEn: 'White',
    hex: '#F5F5F3',
    image: '/assets/products/hoodie-blanc.png',
    accent: '#0A0A0A' as const,
  },
  {
    key: 'vert',
    nameFr: 'Vert',
    nameEn: 'Forest Green',
    hex: '#23543E',
    image: '/assets/products/hoodie-vert.png',
    accent: '#1F4FD8' as const,
  },
  {
    key: 'marron',
    nameFr: 'Marron',
    nameEn: 'Espresso Brown',
    hex: '#6B422E',
    image: '/assets/products/hoodie-marron.png',
    accent: '#E10600' as const,
  },
  {
    key: 'rose',
    nameFr: 'Rose',
    nameEn: 'Studio Rose',
    hex: '#E89EB0',
    image: '/assets/products/hoodie-rose.png',
    accent: '#E10600' as const,
  },
  {
    key: 'creme',
    nameFr: 'Crème',
    nameEn: 'Cream Sand',
    hex: '#EAE0D0',
    image: '/assets/products/hoodie-creme.png',
    accent: '#0A0A0A' as const,
  },
];

const zipHoodieCollection: Product[] = HOODIE_COLORWAYS.map((variant, idx) => {
  const orderedOthers = HOODIE_COLORWAYS.filter((c) => c.key !== variant.key);
  const allOrdered = [variant, ...orderedOthers];

  return {
    id: `fatsly-capuche-${variant.key}`,
    slug: `capuche-zippee-${variant.key}`,
    nameFr: `Capuche Zippée FATSLY — ${variant.nameFr}`,
    nameEn: `FATSLY Zip Hoodie — ${variant.nameEn}`,
    category: 'sweats',
    gender: 'unisexe',
    signSlug: 'gemeaux',
    signNumber: '01',
    priceFcfa: 48000,
    descriptionFr:
      'Nouvelle capsule Capuche Zippée FATSLY. Coupe raglan structurée, molleton épais 460g/m², zip intégral métal argenté, double bande sur les manches et marquage Zodiaque haute densité.',
    descriptionEn:
      'New FATSLY Zip Hoodie Capsule. Structured raglan cut, heavyweight 460gsm fleece, full silver metal zip, twin sleeve stripes, and high-density Zodiac graphic.',
    fabricCareFr: '100% Coton molleton lourd 460g/m². Lavage à 30°C zip fermé sur l’envers.',
    fabricCareEn: '100% Heavyweight fleece cotton 460gsm. Cold wash 30°C zipped inside out.',
    colors: allOrdered.map((c) => ({ nameFr: c.nameFr, nameEn: c.nameEn, hex: c.hex })),
    images: allOrdered.map((c) => c.image),
    modelUrl: HOODIE_3D_MODEL_URL,
    visualType: 'photo',
    available: false,
    sizeStock: { ...CLOTHING_STOCK_ZERO },
    featured: idx === 0,
    isNew: true,
    accentColor: variant.accent,
    reviews: [
      {
        id: `rev-hoodie-${variant.key}`,
        author: 'Cédric K.',
        rating: 5,
        comment: 'Le zip double sens et les manches raglan donnent un tombé incroyable.',
        date: '2026-12-08',
        verified: true,
      },
    ],
  };
});

// New Tank Top (Débardeurs) Collection — Blanc & Noir separated studio shots
const tankTopCollection: Product[] = [
  {
    id: 'fatsly-debardeur-noir',
    slug: 'debardeur-fatsly-noir',
    nameFr: 'Débardeur FATSLY — Noir',
    nameEn: 'FATSLY Tank Top — Black',
    category: 'debardeurs',
    gender: 'unisexe',
    priceFcfa: 18000,
    descriptionFr:
      'Débardeur structuré en coton peigné doux 240g/m², coupe athlétique streetwear, col côtelé renforcé et logo F FATSLY haute densité sur la poitrine.',
    descriptionEn:
      'Structured 240gsm combed cotton tank top, athletic streetwear fit, reinforced ribbed neckline, and high-density F FATSLY chest logo.',
    fabricCareFr: '100% Coton peigné 240g/m². Lavage à 30°C sur l’envers.',
    fabricCareEn: '100% Combed cotton 240gsm. Machine wash 30°C inside out.',
    colors: [
      { nameFr: 'Noir Profond', nameEn: 'Deep Black', hex: '#0A0A0A' },
      { nameFr: 'Blanc Optique', nameEn: 'Optic White', hex: '#FFFFFF' },
    ],
    images: [
      '/assets/products/debardeur-noir.png',
      '/assets/products/debardeur-blanc.png',
    ],
    visualType: 'photo',
    available: false,
    sizeStock: { ...CLOTHING_STOCK_ZERO },
    featured: true,
    isNew: true,
    accentColor: '#0A0A0A',
    reviews: [
      {
        id: 'rev-tank-noir',
        author: 'Franck B.',
        rating: 5,
        comment: 'Coupe super propre, le col tient parfaitement même après lavage.',
        date: '2026-12-14',
        verified: true,
      },
    ],
  },
  {
    id: 'fatsly-debardeur-blanc',
    slug: 'debardeur-fatsly-blanc',
    nameFr: 'Débardeur FATSLY — Blanc',
    nameEn: 'FATSLY Tank Top — White',
    category: 'debardeurs',
    gender: 'unisexe',
    priceFcfa: 18000,
    descriptionFr:
      'Débardeur blanc optique en coton peigné épais 240g/m², étiquette tissée intérieure FATSLY et logo F contrasté noir sur la poitrine.',
    descriptionEn:
      'Optic white heavyweight 240gsm combed cotton tank top, woven FATSLY neck label, and high-contrast black chest logo.',
    fabricCareFr: '100% Coton peigné 240g/m². Lavage à 30°C sur l’envers.',
    fabricCareEn: '100% Combed cotton 240gsm. Machine wash 30°C inside out.',
    colors: [
      { nameFr: 'Blanc Optique', nameEn: 'Optic White', hex: '#FFFFFF' },
      { nameFr: 'Noir Profond', nameEn: 'Deep Black', hex: '#0A0A0A' },
    ],
    images: [
      '/assets/products/debardeur-blanc.png',
      '/assets/products/debardeur-noir.png',
    ],
    visualType: 'photo',
    available: false,
    sizeStock: { ...CLOTHING_STOCK_ZERO },
    featured: false,
    isNew: true,
    accentColor: '#0A0A0A',
    reviews: [],
  },
];

// Additional flagship garments with cleanly separated photos
const extraApparel: Product[] = [
  {
    id: 'fatsly-tee-gemeaux',
    slug: 't-shirt-oversize-gemeaux-01',
    nameFr: 'T-Shirt Oversize Gémeaux Crème',
    nameEn: 'Gemini Cream Oversize Tee',
    category: 't-shirts',
    gender: 'unisexe',
    signSlug: 'gemeaux',
    signNumber: '03',
    priceFcfa: 25000,
    descriptionFr:
      'T-shirt coupe boxy oversize en coton peigné 280g/m² coloris Sable Crème avec illustration Gémeaux et bandes contrastées sur les manches.',
    descriptionEn:
      'Boxy oversize 280gsm combed cotton tee in Cream Sand featuring Gemini artwork and twin sleeve stripes.',
    fabricCareFr: '100% Coton peigné 280g/m². Lavage à 30°C sur l’envers.',
    fabricCareEn: '100% Combed cotton 280gsm. Machine wash 30°C inside out.',
    colors: [
      { nameFr: 'Sable Crème', nameEn: 'Cream Sand', hex: '#EAE0D0' },
      { nameFr: 'Noir Profond', nameEn: 'Deep Black', hex: '#0A0A0A' },
    ],
    images: ['/assets/products/tee-gemeaux.jpg'],
    visualType: 'photo',
    available: false,
    sizeStock: { ...CLOTHING_STOCK_ZERO },
    featured: true,
    isNew: true,
    accentColor: '#0A0A0A',
    reviews: [],
  },
  {
    id: 'fatsly-cargo-scorpion',
    slug: 'pantalon-cargo-scorpion-08',
    nameFr: 'Pantalon Wide Cargo Scorpion 08',
    nameEn: 'Scorpio 08 Wide Cargo Pants',
    category: 'pantalons',
    gender: 'homme',
    signSlug: 'scorpion',
    signNumber: '08',
    priceFcfa: 45000,
    descriptionFr: 'Coupe large architecturale avec poches soufflet et broderie Scorpion bleu cobalt.',
    descriptionEn: 'Architectural wide leg with bellows pockets and cobalt blue Scorpio embroidery.',
    fabricCareFr: '100% Coton ripstop 340g/m². Lavage 30°C.',
    fabricCareEn: '100% Cotton ripstop 340gsm. Machine wash 30°C.',
    colors: [{ nameFr: 'Noir Mat', nameEn: 'Matte Black', hex: '#0A0A0A' }],
    images: [],
    visualType: 'studio-svg',
    available: false,
    sizeStock: { ...CLOTHING_STOCK_ZERO },
    featured: false,
    isNew: true,
    accentColor: '#1F4FD8',
    reviews: [],
  },
];

// Test items & Accessories (Available immediately to test Cart, Mobile Money, Stripe, and COD!)
const accessoriesAndTestItems: Product[] = [
  {
    id: 'fatsly-cap-00',
    slug: 'casquette-fatsly-globe-00',
    nameFr: 'Casquette FATSLY Globe Edition',
    nameEn: 'FATSLY Globe Edition Cap',
    category: 'casquettes',
    gender: 'unisexe',
    signNumber: '00',
    priceFcfa: 15000,
    descriptionFr: 'Casquette 6 panneaux en sergé de coton lourd, broderie 3D du logo F et globe FATSLY. Article disponible immédiatement.',
    descriptionEn: '6-panel heavyweight cotton twill cap, 3D F-mark and FATSLY globe embroidery. Ready to ship.',
    fabricCareFr: '100% Sergé de coton brossé. Nettoyage à la main uniquement.',
    fabricCareEn: '100% Brushed cotton twill. Spot clean only.',
    colors: [
      { nameFr: 'Noir / Blanc', nameEn: 'Black / White', hex: '#0A0A0A' },
      { nameFr: 'Blanc / Rouge', nameEn: 'White / Red', hex: '#FFFFFF' },
    ],
    images: [],
    visualType: 'studio-svg',
    available: true,
    sizeStock: { Unique: 24 },
    featured: true,
    isNew: true,
    isTestItem: true,
    accentColor: '#E10600',
    reviews: [
      {
        id: 'rev-cap-1',
        author: 'Yao K.',
        rating: 5,
        comment: 'Livré en 24h à Cocody via Wave. Qualité impeccable.',
        date: '2026-12-01',
        verified: true,
      },
    ],
  },
  {
    id: 'fatsly-tote-zodiaque',
    slug: 'tote-bag-fatsly-420g',
    nameFr: 'Tote Bag Heavy Canvas 420g',
    nameEn: 'Heavy Canvas Tote Bag 420gsm',
    category: 'accessoires',
    gender: 'unisexe',
    signNumber: '12',
    priceFcfa: 12000,
    descriptionFr: 'Cabas structuré en toile épaisse 420g/m² imprimé des 12 symboles du zodiaque FATSLY. Disponible pour livraison immédiate.',
    descriptionEn: 'Structured 420gsm heavy canvas tote printed with all 12 FATSLY zodiac emblems. Ready to ship.',
    fabricCareFr: '100% Toile de coton brut 420g/m². Lavage à froid.',
    fabricCareEn: '100% Raw cotton canvas 420gsm. Cold wash.',
    colors: [
      { nameFr: 'Écru Naturel', nameEn: 'Natural Ecru', hex: '#F2EDE4' },
      { nameFr: 'Noir Profond', nameEn: 'Deep Black', hex: '#0A0A0A' },
    ],
    images: [],
    visualType: 'studio-svg',
    available: true,
    sizeStock: { Unique: 30 },
    featured: false,
    isNew: false,
    isTestItem: true,
    accentColor: '#0A0A0A',
    reviews: [],
  },
  {
    id: 'fatsly-socks-pack',
    slug: 'chaussettes-fatsly-stripes',
    nameFr: 'Chaussettes Côtelées FATSLY Stripes',
    nameEn: 'FATSLY Stripes Ribbed Socks',
    category: 'accessoires',
    gender: 'unisexe',
    signNumber: '01',
    priceFcfa: 7500,
    descriptionFr: 'Chaussettes mi-mollet en coton peigné avec double bande tissée et monogramme F. Disponibles immédiatement.',
    descriptionEn: 'Mid-calf combed cotton socks with woven twin stripes and F monogram. Available now.',
    fabricCareFr: '85% Coton peigné, 13% Polyamide, 2% Élasthanne. Lavage 40°C.',
    fabricCareEn: '85% Combed cotton, 13% Polyamide, 2% Elastane. Wash 40°C.',
    colors: [
      { nameFr: 'Blanc / Noir', nameEn: 'White / Black', hex: '#FFFFFF' },
      { nameFr: 'Noir / Rouge', nameEn: 'Black / Red', hex: '#0A0A0A' },
    ],
    images: [],
    visualType: 'studio-svg',
    available: true,
    sizeStock: { '39-42': 18, '43-46': 22 },
    featured: false,
    isNew: true,
    isTestItem: true,
    accentColor: '#1F4FD8',
    reviews: [],
  },
];

export const INITIAL_PRODUCTS: Product[] = [
  ...zipHoodieCollection,
  ...tankTopCollection,
  ...extraApparel,
  ...zodiacApparel,
  ...accessoriesAndTestItems,
];
