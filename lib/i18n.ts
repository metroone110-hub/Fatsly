import { Currency, Locale } from './types';

export function formatPrice(priceFcfa: number, currency: Currency): string {
  if (currency === 'EUR') {
    const eur = priceFcfa / 655.957;
    return `${eur.toFixed(0)} €`;
  }
  if (currency === 'USD') {
    const usd = priceFcfa / 605;
    return `$${usd.toFixed(0)}`;
  }
  return `${new Intl.NumberFormat('fr-FR').format(priceFcfa)} FCFA`;
}

export const translations = {
  fr: {
    nav: {
      new: 'Nouveautés',
      collection: 'Collection',
      signs: 'Signes',
      men: 'Hommes',
      women: 'Femmes',
      accessories: 'Accessoires',
      about: 'À propos',
      searchPlaceholder: 'Rechercher un signe, t-shirt, sweat...',
      favorites: 'Favoris',
      account: 'Compte',
      cart: 'Panier',
      home: 'Accueil',
      search: 'Recherche',
    },
    hero: {
      kicker: 'Collection Zodiaque 01—12',
      headline: 'PORTE TON SIGNE.',
      subhead: 'Douze signes. Une identité. Coton épais 280g et coupe oversize structurée.',
      ctaPrimary: 'Explorer la collection',
      ctaSecondary: 'Découvrir les 12 signes',
    },
    product: {
      unavailable: 'Indisponible',
      available: 'Disponible',
      addToCart: 'Ajouter au panier',
      notifyMe: 'Me prévenir quand disponible',
      notifySuccess: 'Vous serez prévenu par email dès le réassort.',
      sizeGuide: 'Guide des tailles',
      selectSize: 'Choisir une taille',
      selectColor: 'Couleur',
      description: 'Description',
      fabricCare: 'Matière & Entretien',
      deliveryEstimate: 'Livraison estimée : 24–48h à Abidjan · 3–5 jours international',
      reviews: 'Avis clients',
      related: 'Pièces associées',
      shareWhatsapp: 'Partager sur WhatsApp',
      copyLink: 'Copier le lien',
    },
    cart: {
      title: 'Votre Panier',
      empty: 'Votre panier est vide.',
      subtotal: 'Sous-total',
      shipping: 'Livraison',
      freeShipping: 'Offerte dès 50 000 FCFA',
      promoPlaceholder: 'Code promo (ex: FATSLY10)',
      apply: 'Appliquer',
      total: 'Total',
      checkout: 'Payer maintenant',
      continueShopping: 'Continuer mes achats',
    },
    footer: {
      tagline: 'Douze signes. Une identité. Maison streetwear fondée à Abidjan.',
      rights: 'Tous droits réservés.',
    },
  },
  en: {
    nav: {
      new: 'New Arrivals',
      collection: 'Collection',
      signs: 'Signs',
      men: 'Men',
      women: 'Women',
      accessories: 'Accessories',
      about: 'About',
      searchPlaceholder: 'Search a sign, tee, hoodie...',
      favorites: 'Favorites',
      account: 'Account',
      cart: 'Bag',
      home: 'Home',
      search: 'Search',
    },
    hero: {
      kicker: 'Zodiac Collection 01—12',
      headline: 'WEAR YOUR SIGN.',
      subhead: 'Twelve signs. One identity. Heavyweight 280gsm cotton with structured oversize fit.',
      ctaPrimary: 'Explore Collection',
      ctaSecondary: 'Discover the 12 Signs',
    },
    product: {
      unavailable: 'Unavailable',
      available: 'In Stock',
      addToCart: 'Add to Bag',
      notifyMe: 'Notify me when available',
      notifySuccess: 'You will be notified by email on restock.',
      sizeGuide: 'Size Guide',
      selectSize: 'Select Size',
      selectColor: 'Color',
      description: 'Description',
      fabricCare: 'Material & Care',
      deliveryEstimate: 'Estimated delivery: 24–48h Abidjan · 3–5 days worldwide',
      reviews: 'Customer Reviews',
      related: 'Related Pieces',
      shareWhatsapp: 'Share on WhatsApp',
      copyLink: 'Copy link',
    },
    cart: {
      title: 'Your Bag',
      empty: 'Your bag is empty.',
      subtotal: 'Subtotal',
      shipping: 'Shipping',
      freeShipping: 'Free from 50,000 FCFA',
      promoPlaceholder: 'Promo code (e.g. FATSLY10)',
      apply: 'Apply',
      total: 'Total',
      checkout: 'Checkout Now',
      continueShopping: 'Continue Shopping',
    },
    footer: {
      tagline: 'Twelve signs. One identity. Streetwear house founded in Abidjan.',
      rights: 'All rights reserved.',
    },
  },
} as const;

export function getT(locale: Locale) {
  return translations[locale];
}
