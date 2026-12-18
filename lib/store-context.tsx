'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { toast } from 'sonner';
import { INITIAL_PRODUCTS } from './catalog-data';
import {
  auth,
  consumeGoogleRedirectResult,
  formatFirebaseAuthError,
  syncFirebaseUserProfile,
} from './firebase';
import { ExchangeRatesSnapshot, setLiveExchangeRates } from './i18n';
import { CartItem, Currency, Locale, Product, UserProfile } from './types';

interface AnnouncementState {
  textFr: string;
  textEn: string;
  active: boolean;
}

interface StoreContextValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  currency: Currency;
  setCurrency: (cur: Currency) => void;
  exchangeRates: ExchangeRatesSnapshot;
  products: Product[];
  refreshProducts: () => Promise<void>;
  announcement: AnnouncementState;
  announcementDismissed: boolean;
  dismissAnnouncement: () => void;
  cart: CartItem[];
  isCartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addToCart: (item: CartItem) => void;
  updateQuantity: (productId: string, size: string, color: string, delta: number) => void;
  removeFromCart: (productId: string, size: string, color: string) => void;
  clearCart: () => void;
  promoCode: string;
  promoDiscountPercent: number;
  applyPromoCode: (code: string) => Promise<{ ok: boolean; message: string }>;
  favorites: string[];
  toggleFavorite: (productId: string) => void;
  user: UserProfile | null;
  authProvider: 'firebase' | 'local' | null;
  authReady: boolean;
  setUser: (user: UserProfile | null, provider?: 'firebase' | 'local' | null) => void;
  refreshUser: () => Promise<void>;
  isSearchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  isAuthModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('fr');
  const [currency, setCurrencyState] = useState<Currency>('FCFA');
  const [exchangeRates, setExchangeRates] = useState<ExchangeRatesSnapshot>({
    fcfaPerEur: 655.957,
    fcfaPerUsd: 605,
    live: false,
  });
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [announcement, setAnnouncement] = useState<AnnouncementState>({
    textFr: 'Livraison partout en Côte d’Ivoire',
    textEn: 'Delivery across Côte d’Ivoire & Worldwide',
    active: true,
  });
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setCartOpen] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [promoDiscountPercent, setPromoDiscountPercent] = useState(0);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [user, setUserState] = useState<UserProfile | null>(null);
  const [authProvider, setAuthProvider] = useState<'firebase' | 'local' | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSearchOpen, setSearchOpen] = useState(false);
  const [isAuthModalOpen, setAuthModalOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const setUser = useCallback(
    (nextUser: UserProfile | null, provider?: 'firebase' | 'local' | null) => {
      setUserState(nextUser);
      if (nextUser === null) {
        setAuthProvider(null);
      } else if (provider !== undefined) {
        setAuthProvider(provider);
      }
    },
    []
  );

  const refreshProducts = useCallback(async () => {
    try {
      const res = await fetch('/api/catalog', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.products)) {
        setProducts(data.products);
      }
      if (data.announcement) {
        setAnnouncement(data.announcement);
      }
    } catch {
      // Keep initial catalog fallback
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data.user) {
        setUserState(data.user);
        setAuthProvider(String(data.user.id || '').startsWith('fb-') ? 'firebase' : 'local');
      } else {
        setUserState(null);
        setAuthProvider(null);
      }
    } catch {
      // Ignore network errors
    }
  }, []);

  useEffect(() => {
    void consumeGoogleRedirectResult().catch((err) => {
      const formatted = formatFirebaseAuthError(err);
      if (!formatted.cancelled) {
        toast.error(formatted.message);
      }
    });

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        let fbProfile: UserProfile = {
          id: fbUser.uid,
          email: fbUser.email || '',
          fullName: fbUser.displayName || 'Client FATSLY',
          role: 'customer',
          emailVerified: fbUser.emailVerified,
          notifyDrops: true,
          notifyOrders: true,
          addresses: [],
          createdAt: fbUser.metadata.creationTime || new Date().toISOString(),
        };

        try {
          fbProfile = await syncFirebaseUserProfile(fbUser);
        } catch {
          // Keep resilient fallback profile if Firestore is unreachable
        }

        try {
          const idToken = await fbUser.getIdToken();
          const res = await fetch('/api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'firebase_session',
              idToken,
              fullName: fbProfile.fullName,
              phone: fbProfile.phone,
              zodiacSign: fbProfile.zodiacSign,
            }),
          });
          if (res.ok) {
            const data = (await res.json()) as { user?: UserProfile };
            if (data.user) {
              fbProfile = {
                ...data.user,
                fullName:
                  data.user.fullName && data.user.fullName !== 'Client FATSLY'
                    ? data.user.fullName
                    : fbProfile.fullName,
                phone: data.user.phone || fbProfile.phone,
                zodiacSign: data.user.zodiacSign || fbProfile.zodiacSign,
                emailVerified: Boolean(data.user.emailVerified || fbProfile.emailVerified),
                addresses:
                  fbProfile.addresses.length > 0 ? fbProfile.addresses : data.user.addresses || [],
              };
            }
          }
        } catch {
          // Non-fatal if session bridge fails offline
        }

        setUserState(fbProfile);
        setAuthProvider('firebase');
      } else {
        await refreshUser();
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [refreshUser]);

  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        const savedCart = localStorage.getItem('fatsly_cart');
        const savedFavs = localStorage.getItem('fatsly_favorites');
        const savedLocale = localStorage.getItem('fatsly_locale') as Locale | null;
        const savedCurrency = localStorage.getItem('fatsly_currency') as Currency | null;
        if (savedCart) setCart(JSON.parse(savedCart));
        if (savedFavs) setFavorites(JSON.parse(savedFavs));
        if (savedLocale === 'fr' || savedLocale === 'en') setLocaleState(savedLocale);
        if (savedCurrency === 'FCFA' || savedCurrency === 'EUR' || savedCurrency === 'USD') {
          setCurrencyState(savedCurrency);
        }
      } catch {
        // Ignore storage errors
      }
      setHydrated(true);
      void refreshProducts();
      void fetch('/api/rates', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data && typeof data.fcfaPerEur === 'number' && typeof data.fcfaPerUsd === 'number') {
            const snap: ExchangeRatesSnapshot = {
              fcfaPerEur: data.fcfaPerEur,
              fcfaPerUsd: data.fcfaPerUsd,
              updatedAt: data.updatedAt,
              live: Boolean(data.live),
            };
            setLiveExchangeRates(snap);
            setExchangeRates(snap);
          }
        })
        .catch(() => {});
    });
  }, [refreshProducts]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem('fatsly_cart', JSON.stringify(cart));
    } catch {}
  }, [cart, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem('fatsly_favorites', JSON.stringify(favorites));
    } catch {}
  }, [favorites, hydrated]);

  const setLocale = (loc: Locale) => {
    setLocaleState(loc);
    try {
      localStorage.setItem('fatsly_locale', loc);
    } catch {}
  };

  const setCurrency = (cur: Currency) => {
    setCurrencyState(cur);
    try {
      localStorage.setItem('fatsly_currency', cur);
    } catch {}
  };

  const addToCart = useCallback((item: CartItem) => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (c) =>
          c.productId === item.productId &&
          c.size === item.size &&
          c.color === item.color
      );
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], quantity: updated[idx].quantity + item.quantity };
        return updated;
      }
      return [...prev, item];
    });
    setCartOpen(true);
  }, []);

  const updateQuantity = useCallback(
    (productId: string, size: string, color: string, delta: number) => {
      setCart((prev) =>
        prev
          .map((item) => {
            if (
              item.productId === productId &&
              item.size === size &&
              item.color === color
            ) {
              return { ...item, quantity: Math.max(0, item.quantity + delta) };
            }
            return item;
          })
          .filter((item) => item.quantity > 0)
      );
    },
    []
  );

  const removeFromCart = useCallback(
    (productId: string, size: string, color: string) => {
      setCart((prev) =>
        prev.filter(
          (item) =>
            !(
              item.productId === productId &&
              item.size === size &&
              item.color === color
            )
        )
      );
    },
    []
  );

  const clearCart = useCallback(() => {
    setCart([]);
    setPromoCode('');
    setPromoDiscountPercent(0);
  }, []);

  const applyPromoCode = useCallback(async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) {
      setPromoCode('');
      setPromoDiscountPercent(0);
      return { ok: false, message: 'Code vide.' };
    }
    try {
      const res = await fetch('/api/orders?validatePromo=' + encodeURIComponent(clean));
      const data = await res.json();
      if (data.valid) {
        setPromoCode(clean);
        setPromoDiscountPercent(data.discountPercent);
        return { ok: true, message: `-${data.discountPercent}% appliqué` };
      }
      return { ok: false, message: 'Code promo invalide ou expiré.' };
    } catch {
      return { ok: false, message: 'Erreur de vérification.' };
    }
  }, []);

  const toggleFavorite = useCallback((productId: string) => {
    setFavorites((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  }, []);

  const dismissAnnouncement = useCallback(() => {
    setAnnouncementDismissed(true);
  }, []);

  return (
    <StoreContext.Provider
      value={{
        locale,
        setLocale,
        currency,
        setCurrency,
        exchangeRates,
        products,
        refreshProducts,
        announcement,
        announcementDismissed,
        dismissAnnouncement,
        cart,
        isCartOpen,
        setCartOpen,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        promoCode,
        promoDiscountPercent,
        applyPromoCode,
        favorites,
        toggleFavorite,
        user,
        authProvider,
        authReady,
        setUser,
        refreshUser,
        isSearchOpen,
        setSearchOpen,
        isAuthModalOpen,
        setAuthModalOpen,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
