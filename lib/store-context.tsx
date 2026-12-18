'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { toast } from 'sonner';
import { INITIAL_PRODUCTS } from './catalog-data';
import {
  auth,
  clearFirebaseCart,
  consumeGoogleRedirectResult,
  formatFirebaseAuthError,
  removeFirebaseCartItem,
  setFirebaseFavorite,
  subscribeFirebaseCart,
  subscribeFirebaseFavorites,
  syncFirebaseUserProfile,
  upsertFirebaseCartItem,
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
  favoritesSynced: boolean;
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

const GUEST_CART_KEY = 'fatsly_guest_cart';
const GUEST_FAVS_KEY = 'fatsly_guest_favorites';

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
  const [favoritesSynced, setFavoritesSynced] = useState(false);
  const [user, setUserState] = useState<UserProfile | null>(null);
  const [authProvider, setAuthProvider] = useState<'firebase' | 'local' | null>(null);
  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSearchOpen, setSearchOpen] = useState(false);
  const [isAuthModalOpen, setAuthModalOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const cartRef = useRef<CartItem[]>([]);
  const favoritesRef = useRef<string[]>([]);
  const userRef = useRef<UserProfile | null>(null);
  const fbUidRef = useRef<string | null>(null);

  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);
  useEffect(() => {
    favoritesRef.current = favorites;
  }, [favorites]);
  useEffect(() => {
    userRef.current = user;
  }, [user]);
  useEffect(() => {
    fbUidRef.current = firebaseUid;
  }, [firebaseUid]);

  const setUser = useCallback(
    (nextUser: UserProfile | null, provider?: 'firebase' | 'local' | null) => {
      setUserState(nextUser);
      if (nextUser === null) {
        setAuthProvider(null);
        setFirebaseUid(null);
        setFavorites([]);
        setCart([]);
        setFavoritesSynced(false);
        try {
          localStorage.removeItem(GUEST_FAVS_KEY);
          localStorage.removeItem(GUEST_CART_KEY);
          localStorage.removeItem('fatsly_favorites');
          localStorage.removeItem('fatsly_cart');
        } catch {}
      } else {
        if (provider !== undefined) {
          setAuthProvider(provider);
        }
        if (provider === 'firebase') {
          const activeUid =
            auth.currentUser?.uid ||
            (nextUser.id.startsWith('fb-') ? nextUser.id.slice(3) : nextUser.id);
          setFirebaseUid(activeUid);
        } else if (provider === 'local') {
          setFirebaseUid(null);
        }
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
        const isFb = String(data.user.id || '').startsWith('fb-');
        setAuthProvider(isFb ? 'firebase' : 'local');
        setFirebaseUid(isFb ? String(data.user.id).slice(3) : null);
      } else {
        setUserState(null);
        setAuthProvider(null);
        setFirebaseUid(null);
      }
    } catch {
      // Ignore network errors
    }
  }, []);

  // Auth listener & Firebase -> backend session bridge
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
        setFirebaseUid(fbUser.uid);
      } else {
        await refreshUser();
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [refreshUser]);

  // Initial client preferences & guest cart/favorites (only when logged out)
  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        // Clear old shared cross-account keys so previous users' likes never bleed into other accounts
        localStorage.removeItem('fatsly_favorites');
        localStorage.removeItem('fatsly_cart');

        const savedLocale = localStorage.getItem('fatsly_locale') as Locale | null;
        const savedCurrency = localStorage.getItem('fatsly_currency') as Currency | null;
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

  // Real-time account-scoped favorites & cart sync (Firestore onSnapshot + server DB mirror)
  const activeUserId = user?.id || null;
  const activeEmailVerified = Boolean(auth.currentUser?.emailVerified && firebaseUid && auth.currentUser?.uid === firebaseUid);

  useEffect(() => {
    if (!authReady) return;

    // Logged-out visitor: strictly local guest session storage (never mixed with any account)
    if (!activeUserId) {
      Promise.resolve().then(() => {
        setFavoritesSynced(false);
        try {
          const savedCart = localStorage.getItem(GUEST_CART_KEY);
          const savedFavs = localStorage.getItem(GUEST_FAVS_KEY);
          setCart(savedCart ? (JSON.parse(savedCart) as CartItem[]) : []);
          setFavorites(savedFavs ? (JSON.parse(savedFavs) as string[]) : []);
        } catch {
          setCart([]);
          setFavorites([]);
        }
      });
      return;
    }

    let cancelled = false;
    const unsubs: Array<() => void> = [];

    // 1. Always load authoritative server DB record for this specific userId
    void fetch('/api/account-data', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { favorites?: string[]; cart?: CartItem[] } | null) => {
        if (cancelled || !data) return;
        if (Array.isArray(data.favorites)) {
          setFavorites(data.favorites);
        }
        if (Array.isArray(data.cart)) {
          setCart(data.cart);
        }
        setFavoritesSynced(true);
      })
      .catch(() => {});

    // 2. When signed in with a verified Firebase (Gmail) account, attach real-time Firestore listeners
    if (firebaseUid && activeEmailVerified) {
      const unsubFavs = subscribeFirebaseFavorites(firebaseUid, (ids) => {
        if (cancelled) return;
        setFavorites(ids);
        setFavoritesSynced(true);
      });
      const unsubCart = subscribeFirebaseCart(firebaseUid, (items) => {
        if (cancelled) return;
        setCart(items);
      });
      unsubs.push(unsubFavs, unsubCart);
    }

    return () => {
      cancelled = true;
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, activeUserId, firebaseUid, activeEmailVerified]);

  // Persist guest changes only when logged out
  useEffect(() => {
    if (!hydrated || !authReady || activeUserId) return;
    try {
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cart));
    } catch {}
  }, [cart, hydrated, authReady, activeUserId]);

  useEffect(() => {
    if (!hydrated || !authReady || activeUserId) return;
    try {
      localStorage.setItem(GUEST_FAVS_KEY, JSON.stringify(favorites));
    } catch {}
  }, [favorites, hydrated, authReady, activeUserId]);

  const syncServerCart = useCallback((nextCart: CartItem[]) => {
    if (!userRef.current) return;
    void fetch('/api/account-data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'set_cart', cart: nextCart }),
    }).catch(() => {});
  }, []);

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

  const addToCart = useCallback(
    (item: CartItem) => {
      const prev = cartRef.current;
      const idx = prev.findIndex(
        (c) =>
          c.productId === item.productId &&
          c.size === item.size &&
          c.color === item.color
      );
      let nextItem: CartItem;
      let nextCart: CartItem[];
      if (idx >= 0) {
        nextItem = {
          ...prev[idx],
          quantity: Math.min(20, prev[idx].quantity + item.quantity),
        };
        nextCart = [...prev];
        nextCart[idx] = nextItem;
      } else {
        nextItem = { ...item, quantity: Math.max(1, Math.min(20, item.quantity)) };
        nextCart = [...prev, nextItem];
      }

      setCart(nextCart);
      setCartOpen(true);

      if (userRef.current) {
        syncServerCart(nextCart);
        const uid = fbUidRef.current;
        if (uid && auth.currentUser?.emailVerified && auth.currentUser.uid === uid) {
          void upsertFirebaseCartItem(uid, nextItem).catch(() => {});
        }
      }
    },
    [syncServerCart]
  );

  const updateQuantity = useCallback(
    (productId: string, size: string, color: string, delta: number) => {
      const prev = cartRef.current;
      let modifiedItem: CartItem | null = null;
      let removed = false;

      const nextCart = prev
        .map((item) => {
          if (
            item.productId === productId &&
            item.size === size &&
            item.color === color
          ) {
            const nextQty = Math.min(20, Math.max(0, item.quantity + delta));
            if (nextQty <= 0) {
              removed = true;
              return { ...item, quantity: 0 };
            }
            modifiedItem = { ...item, quantity: nextQty };
            return modifiedItem;
          }
          return item;
        })
        .filter((item) => item.quantity > 0);

      setCart(nextCart);

      if (userRef.current) {
        syncServerCart(nextCart);
        const uid = fbUidRef.current;
        if (uid && auth.currentUser?.emailVerified && auth.currentUser.uid === uid) {
          if (removed) {
            void removeFirebaseCartItem(uid, productId, size, color).catch(() => {});
          } else if (modifiedItem) {
            void upsertFirebaseCartItem(uid, modifiedItem).catch(() => {});
          }
        }
      }
    },
    [syncServerCart]
  );

  const removeFromCart = useCallback(
    (productId: string, size: string, color: string) => {
      const nextCart = cartRef.current.filter(
        (item) =>
          !(
            item.productId === productId &&
            item.size === size &&
            item.color === color
          )
      );
      setCart(nextCart);

      if (userRef.current) {
        syncServerCart(nextCart);
        const uid = fbUidRef.current;
        if (uid && auth.currentUser?.emailVerified && auth.currentUser.uid === uid) {
          void removeFirebaseCartItem(uid, productId, size, color).catch(() => {});
        }
      }
    },
    [syncServerCart]
  );

  const clearCart = useCallback(() => {
    setCart([]);
    setPromoCode('');
    setPromoDiscountPercent(0);

    if (userRef.current) {
      void fetch('/api/account-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'clear_cart' }),
      }).catch(() => {});
      const uid = fbUidRef.current;
      if (uid && auth.currentUser?.emailVerified && auth.currentUser.uid === uid) {
        void clearFirebaseCart(uid).catch(() => {});
      }
    }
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
    const prev = favoritesRef.current;
    const isCurrentlyFav = prev.includes(productId);
    const nextLiked = !isCurrentlyFav;
    const nextFavs = nextLiked
      ? [...prev, productId]
      : prev.filter((id) => id !== productId);

    setFavorites(nextFavs);

    const activeUser = userRef.current;
    if (!activeUser) {
      if (nextLiked) {
        toast.info('Connectez-vous pour enregistrer ce favori sur votre compte.');
      }
      return;
    }

    // 1. Server DB persistence scoped to authenticated userId
    void fetch('/api/account-data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_favorite', productId }),
    }).catch(() => {});

    // 2. Real-time Firestore persistence scoped to /users/{uid}/favorites/{productId}
    const uid = fbUidRef.current;
    if (uid && auth.currentUser?.emailVerified && auth.currentUser.uid === uid) {
      void setFirebaseFavorite(uid, productId, nextLiked).catch(() => {});
    }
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
        favoritesSynced,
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
