'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCircle2, Crosshair, Lock, LogOut, Plus, Shield, Tag, Trash2 } from 'lucide-react';
import {
  adminUpdateFirebaseShipment,
  FirebaseShipment,
  isFirebaseAdminUser,
  subscribeAllFirebaseShipments,
} from '@/lib/firebase';
import { useRealtime } from '@/lib/realtime-client';
import { useStore } from '@/lib/store-context';
import { formatPrice } from '@/lib/i18n';
import { Order, OrderStatus, Product, ProductCategory, PromoCode, RestockAlert, UserProfile } from '@/lib/types';
import { ZODIAC_SIGNS } from '@/lib/zodiac-data';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';

interface AdminStats {
  totalSalesFcfa: number;
  ordersCount: number;
  productsCount: number;
  availableCount: number;
  restockAlertsCount: number;
  customersCount: number;
}

export default function AdminPage() {
  const { products, refreshProducts, currency } = useStore();
  const { demand, realtimeLive } = useRealtime();
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [password, setPassword] = useState('');

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [fbShipments, setFbShipments] = useState<FirebaseShipment[]>([]);
  const [isFbAdmin, setIsFbAdmin] = useState(false);
  const [courierNotes, setCourierNotes] = useState<Record<string, string>>({});
  const [courierEta, setCourierEta] = useState<Record<string, string>>({});
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([]);
  const [restockAlerts, setRestockAlerts] = useState<RestockAlert[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);

  // Announcement state
  const [bannerFr, setBannerFr] = useState('Livraison partout en Côte d’Ivoire');
  const [bannerEn, setBannerEn] = useState('Delivery across Côte d’Ivoire & Worldwide');
  const [bannerActive, setBannerActive] = useState(true);

  // New Promo state
  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoPct, setNewPromoPct] = useState(10);

  // New Product state
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState<ProductCategory>('t-shirts');
  const [prodPrice, setProdPrice] = useState(25000);
  const [prodSign, setProdSign] = useState('belier');
  const [prodAvail, setProdAvail] = useState(false);

  const loadAdmin = useCallback(async () => {
    try {
      const res = await fetch('/api/admin', { cache: 'no-store' });
      const data = await res.json();
      setAuthenticated(Boolean(data.authenticated));
      setNeedsSetup(Boolean(data.needsSetup));
      if (data.authenticated) {
        setStats(data.stats);
        setOrders(data.orders || []);
        setPromoCodes(data.promoCodes || []);
        setRestockAlerts(data.restockAlerts || []);
        setCustomers(data.customers || []);
        if (data.announcement) {
          setBannerFr(data.announcement.textFr);
          setBannerEn(data.announcement.textEn);
          setBannerActive(data.announcement.active);
        }
      }
    } catch {
      toast.error('Impossible de charger le panneau admin.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(() => {
      void loadAdmin();
    });
  }, [loadAdmin]);

  useEffect(() => {
    const onRealtime = (ev: Event) => {
      const detail = (ev as CustomEvent<{ type?: string }>).detail;
      if (
        authenticated &&
        (detail?.type === 'order:created' || detail?.type === 'order:status_updated')
      ) {
        void loadAdmin();
      }
    };
    window.addEventListener('fatsly-realtime-event', onRealtime);
    return () => window.removeEventListener('fatsly-realtime-event', onRealtime);
  }, [authenticated, loadAdmin]);

  // Real-time Firebase shipments listener for verified admin (metroone110@gmail.com)
  useEffect(() => {
    const fbAdmin = isFirebaseAdminUser();
    Promise.resolve().then(() => setIsFbAdmin(fbAdmin));
    if (!fbAdmin) return;
    const unsub = subscribeAllFirebaseShipments((rows) => {
      setFbShipments(rows);
    });
    return () => unsub();
  }, [authenticated]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: needsSetup ? 'setup' : 'login',
        password,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || 'Authentification refusée.');
    } else {
      setPassword('');
      toast.success('Espace administrateur déverrouillé.');
      loadAdmin();
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    });
    setAuthenticated(false);
  };

  const toggleProductAvailability = async (product: Product, nextAvail: boolean) => {
    const nextStock = { ...product.sizeStock };
    if (nextAvail) {
      Object.keys(nextStock).forEach((sz) => {
        if ((nextStock[sz] ?? 0) === 0) nextStock[sz] = 10;
      });
    }
    const res = await fetch('/api/catalog', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productId: product.id,
        available: nextAvail,
        sizeStock: nextStock,
      }),
    });
    if (res.ok) {
      await refreshProducts();
      await loadAdmin();
      toast.success(
        `${product.nameFr} est maintenant ${nextAvail ? 'Disponible' : 'Indisponible'}`
      );
    }
  };

  const updateSizeStock = async (product: Product, size: string, qty: number) => {
    const nextStock = { ...product.sizeStock, [size]: Math.max(0, qty) };
    const res = await fetch('/api/catalog', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productId: product.id,
        sizeStock: nextStock,
      }),
    });
    if (res.ok) {
      await refreshProducts();
      toast.success(`Stock ${size} mis à jour`);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const signObj = ZODIAC_SIGNS.find((s) => s.slug === prodSign);
    const res = await fetch('/api/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nameFr: prodName,
        nameEn: prodName,
        category: prodCategory,
        priceFcfa: Number(prodPrice),
        signSlug: prodSign || undefined,
        signNumber: signObj?.number,
        available: prodAvail,
        sizeStock: prodAvail
          ? { S: 10, M: 10, L: 10, XL: 10 }
          : { S: 0, M: 0, L: 0, XL: 0 },
      }),
    });
    if (res.ok) {
      setProdName('');
      await refreshProducts();
      await loadAdmin();
      toast.success('Produit ajouté au catalogue.');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    const res = await fetch(`/api/catalog?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      await refreshProducts();
      await loadAdmin();
      toast.success('Produit supprimé.');
    }
  };

  const handleOrderStatus = async (orderId: string, status: OrderStatus) => {
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_order_status', orderId, status }),
    });
    if (res.ok) {
      loadAdmin();
      toast.success(`Commande ${orderId} : ${status}`);
    }
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/catalog', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        announcement: { textFr: bannerFr, textEn: bannerEn, active: bannerActive },
      }),
    });
    if (res.ok) {
      await refreshProducts();
      toast.success('Bannière d’annonce mise à jour.');
    }
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create_promo',
        code: newPromoCode,
        discountPercent: Number(newPromoPct),
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setPromoCodes(data.promoCodes);
      setNewPromoCode('');
      toast.success('Code promo créé.');
    } else {
      toast.error(data.error || 'Erreur');
    }
  };

  const handleTogglePromo = async (code: string) => {
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_promo', code }),
    });
    const data = await res.json();
    if (res.ok) setPromoCodes(data.promoCodes);
  };

  const handleShipmentUpdate = async (
    shipment: FirebaseShipment,
    nextStatus: OrderStatus,
    validated: boolean,
    withMyGps = false
  ) => {
    let courierLat = shipment.courierLat;
    let courierLng = shipment.courierLng;

    const applyUpdate = async () => {
      const etaVal = Number(courierEta[shipment.trackingCode]);
      const ok = await adminUpdateFirebaseShipment(shipment, {
        status: nextStatus,
        adminValidated: validated,
        courierLat,
        courierLng,
        etaMinutes: Number.isFinite(etaVal) && etaVal > 0 ? etaVal : shipment.etaMinutes,
        statusNote: courierNotes[shipment.trackingCode] ?? shipment.statusNote,
      });
      if (ok) {
        toast.success(`Colis ${shipment.trackingCode} mis à jour en temps réel.`);
      } else {
        toast.error('Impossible de mettre à jour ce colis sur Firebase.');
      }
    };

    if (withMyGps && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          courierLat = pos.coords.latitude;
          courierLng = pos.coords.longitude;
          void applyUpdate();
        },
        () => {
          toast.error('Autorisez le GPS pour partager la position livreur.');
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
      return;
    }

    await applyUpdate();
  };

  if (loading) {
    return <div className="max-w-[1440px] mx-auto px-6 py-20 text-sm">Chargement...</div>;
  }

  if (!authenticated && !isFbAdmin) {
    return (
      <div className="max-w-[460px] mx-auto px-5 py-20">
        <div className="border border-neutral-200 p-8 bg-white space-y-5">
          <div className="flex items-center gap-2 text-[#E10600]">
            <Shield className="h-5 w-5" />
            <span className="text-xs font-bold uppercase tracking-widest">
              Accès protégé
            </span>
          </div>

          <h1 className="font-display text-2xl font-extrabold uppercase">
            {needsSetup ? 'Initialiser l’accès Admin' : 'Administration FATSLY'}
          </h1>

          <p className="text-xs text-neutral-600 leading-relaxed">
            {needsSetup
              ? 'Définissez votre mot de passe administrateur (8+ caractères) pour sécuriser la gestion des stocks, commandes et alertes.'
              : 'Entrez votre mot de passe administrateur pour gérer les produits et activer les ventes.'}
          </p>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <Input
              type="password"
              required
              minLength={needsSetup ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={needsSetup ? 'Nouveau mot de passe (8+ car.)' : 'Mot de passe admin'}
            />
            <Button type="submit" size="lg" className="w-full">
              <Lock className="h-4 w-4" />
              <span>{needsSetup ? 'Enregistrer & Accéder' : 'Déverrouiller'}</span>
            </Button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-10 lg:py-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-neutral-200 mb-8">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E10600]">
            Back-office Studio
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight mt-1">
            Administration FATSLY
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="px-3 py-1.5 bg-[#F7F7F7] border border-neutral-200 text-xs font-semibold flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${realtimeLive ? 'bg-[#10B981]' : 'bg-amber-400'}`}
            />
            <span>
              {realtimeLive ? 'Temps réel' : 'Sync'} · {demand.onlineClients} connecté(s) · Demande {demand.demandLabel}
            </span>
          </div>
          <Button variant="outline" onClick={handleLogout}>
            <LogOut className="h-4 w-4" />
            <span>Verrouiller</span>
          </Button>
        </div>
      </div>

      {/* KPI Dashboard */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
          <div className="border border-neutral-200 p-5">
            <p className="text-[11px] font-bold uppercase tracking-widest text-neutral-500">
              Ventes totales
            </p>
            <p className="font-display text-2xl font-extrabold mt-1 tabular-nums">
              {formatPrice(stats.totalSalesFcfa, currency)}
            </p>
          </div>
          <div className="border border-neutral-200 p-5">
            <p className="text-[11px] font-bold uppercase tracking-widest text-neutral-500">
              Commandes
            </p>
            <p className="font-display text-2xl font-extrabold mt-1 tabular-nums">
              {stats.ordersCount}
            </p>
          </div>
          <div className="border border-neutral-200 p-5">
            <p className="text-[11px] font-bold uppercase tracking-widest text-neutral-500">
              Produits disponibles
            </p>
            <p className="font-display text-2xl font-extrabold mt-1 tabular-nums">
              {stats.availableCount} / {products.length}
            </p>
          </div>
          <div className="border border-neutral-200 p-5">
            <p className="text-[11px] font-bold uppercase tracking-widest text-neutral-500">
              Alertes « Me prévenir »
            </p>
            <p className="font-display text-2xl font-extrabold text-[#1F4FD8] mt-1 tabular-nums">
              {stats.restockAlertsCount}
            </p>
          </div>
        </div>
      )}

      <Tabs defaultValue="produits">
        <TabsList>
          <TabsTrigger value="produits">Produits & Disponibilité</TabsTrigger>
          <TabsTrigger value="commandes">
            Colis & Commandes ({fbShipments.length + orders.length})
          </TabsTrigger>
          <TabsTrigger value="alertes">Me prévenir ({restockAlerts.length})</TabsTrigger>
          <TabsTrigger value="promos">Codes Promo & Bannière</TabsTrigger>
          <TabsTrigger value="clients">Clients ({customers.length})</TabsTrigger>
        </TabsList>

        {/* Tab 1: Products & Toggle Disponible / Indisponible */}
        <TabsContent value="produits" className="space-y-8">
          <div className="border border-neutral-200 divide-y divide-neutral-200">
            {products.map((product) => (
              <div
                key={product.id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs text-neutral-400">
                      {product.signNumber || '00'}
                    </span>
                    <h3 className="font-bold text-sm truncate">{product.nameFr}</h3>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 ${
                        product.available
                          ? 'bg-[#1F4FD8] text-white'
                          : 'bg-neutral-200 text-neutral-700'
                      }`}
                    >
                      {product.available ? 'Disponible' : 'Indisponible'}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 mt-1 tabular-nums">
                    {product.category} · {formatPrice(product.priceFcfa, 'FCFA')}
                  </p>
                </div>

                {/* Stock par taille */}
                <div className="flex flex-wrap items-center gap-2">
                  {Object.entries(product.sizeStock).map(([sz, qty]) => (
                    <label
                      key={sz}
                      className="flex items-center gap-1 border border-neutral-200 px-2 py-1 text-xs"
                    >
                      <span className="font-bold">{sz}:</span>
                      <input
                        type="number"
                        min={0}
                        value={qty}
                        onChange={(e) =>
                          updateSizeStock(product, sz, Number(e.target.value))
                        }
                        className="w-12 text-center font-mono focus:outline-none"
                      />
                    </label>
                  ))}
                </div>

                {/* Master switch Disponible / Indisponible */}
                <div className="flex items-center gap-4 shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold">En vente</span>
                    <Switch
                      checked={product.available}
                      onCheckedChange={(checked) =>
                        toggleProductAvailability(product, checked)
                      }
                    />
                  </div>
                  <button
                    onClick={() => handleDeleteProduct(product.id)}
                    aria-label="Supprimer le produit"
                    className="p-2 text-neutral-400 hover:text-[#E10600] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Add New Product */}
          <form
            onSubmit={handleCreateProduct}
            className="border border-neutral-200 p-6 bg-[#F7F7F7] space-y-4 max-w-2xl"
          >
            <h3 className="font-display text-base font-extrabold uppercase flex items-center gap-2">
              <Plus className="h-4 w-4" />
              <span>Ajouter un produit</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                required
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                placeholder="Nom du produit (ex: Sweat Lion Noir)"
                className="bg-white"
              />
              <Input
                type="number"
                required
                value={prodPrice}
                onChange={(e) => setProdPrice(Number(e.target.value))}
                placeholder="Prix FCFA"
                className="bg-white"
              />
              <select
                value={prodCategory}
                onChange={(e) => setProdCategory(e.target.value as ProductCategory)}
                className="h-11 px-3 border border-neutral-300 bg-white text-sm"
              >
                <option value="t-shirts">T-Shirts</option>
                <option value="debardeurs">Débardeurs</option>
                <option value="manches-longues">Manches Longues</option>
                <option value="sweats">Sweats</option>
                <option value="pantalons">Pantalons</option>
                <option value="casquettes">Casquettes</option>
                <option value="accessoires">Accessoires</option>
              </select>
              <select
                value={prodSign}
                onChange={(e) => setProdSign(e.target.value)}
                className="h-11 px-3 border border-neutral-300 bg-white text-sm"
              >
                <option value="">Aucun signe</option>
                {ZODIAC_SIGNS.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.number} · {s.nameFr}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={prodAvail}
                onChange={(e) => setProdAvail(e.target.checked)}
                className="accent-[#0A0A0A]"
              />
              <span>Rendre disponible immédiatement</span>
            </label>
            <Button type="submit">Créer le produit</Button>
          </form>
        </TabsContent>

        {/* Tab 2: Orders & Real-Time Firebase Parcel Validation */}
        <TabsContent value="commandes" className="space-y-6">
          {isFbAdmin && (
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-neutral-200 pb-2">
                <h3 className="font-display text-sm font-extrabold uppercase">
                  Colis synchronisés en temps réel (Firebase · {fbShipments.length})
                </h3>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#10B981]">
                  <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                  <span>Temps réel</span>
                </span>
              </div>

              {fbShipments.length === 0 ? (
                <p className="text-sm text-neutral-500 py-4">
                  Aucun colis Firebase pour le moment.
                </p>
              ) : (
                fbShipments.map((shp) => (
                  <div
                    key={shp.trackingCode}
                    className="border border-neutral-200 bg-white p-5 space-y-4"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <p className="font-mono text-xs text-neutral-600 flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-[#0A0A0A]">{shp.trackingCode}</span>
                          <span>· {shp.orderId}</span>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                              shp.adminValidated
                                ? 'bg-emerald-100 text-[#065F46]'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {shp.adminValidated ? 'Validé' : 'En attente de validation'}
                          </span>
                        </p>
                        <p className="text-sm font-bold">
                          {shp.city} {shp.commune ? `(${shp.commune})` : ''} · {shp.itemCount} article(s) ·{' '}
                          {formatPrice(shp.totalFcfa, 'FCFA')}
                        </p>
                        {typeof shp.courierLat === 'number' && typeof shp.courierLng === 'number' && (
                          <p className="text-[11px] font-mono text-[#1F4FD8]">
                            GPS livreur : {shp.courierLat.toFixed(5)}, {shp.courierLng.toFixed(5)}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {!shp.adminValidated && (
                          <Button
                            size="sm"
                            onClick={() => void handleShipmentUpdate(shp, 'payee', true)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Valider le colis</span>
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleShipmentUpdate(shp, 'expediee', true, true)}
                        >
                          <Crosshair className="h-3.5 w-3.5" />
                          <span>Partager GPS livreur</span>
                        </Button>
                        <select
                          value={shp.status}
                          onChange={(e) =>
                            void handleShipmentUpdate(
                              shp,
                              e.target.value as OrderStatus,
                              e.target.value !== 'en_attente' && e.target.value !== 'annulee'
                                ? true
                                : shp.adminValidated
                            )
                          }
                          className="h-9 px-2.5 border border-neutral-300 bg-white text-xs font-bold uppercase"
                        >
                          <option value="en_attente">En attente</option>
                          <option value="payee">Validée / Payée</option>
                          <option value="expediee">Expédiée</option>
                          <option value="livree">Livrée</option>
                          <option value="annulee">Annulée</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <Input
                        value={courierNotes[shp.trackingCode] ?? shp.statusNote ?? ''}
                        onChange={(e) =>
                          setCourierNotes((p) => ({ ...p, [shp.trackingCode]: e.target.value }))
                        }
                        placeholder="Note client (ex : Livreur en route...)"
                        className="sm:col-span-2 h-9 text-xs"
                      />
                      <Input
                        type="number"
                        min={0}
                        value={courierEta[shp.trackingCode] ?? (shp.etaMinutes ? String(shp.etaMinutes) : '')}
                        onChange={(e) =>
                          setCourierEta((p) => ({ ...p, [shp.trackingCode]: e.target.value }))
                        }
                        placeholder="ETA (min)"
                        className="h-9 text-xs"
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {orders.map((ord) => (
            <div
              key={ord.id}
              className="border border-neutral-200 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <p className="font-mono text-xs text-neutral-500">
                  {ord.id} · {ord.trackingCode} · {ord.paymentProvider}
                </p>
                <p className="text-sm font-bold">
                  {ord.customerName} ({ord.customerPhone}) — {ord.shippingAddress.city}
                </p>
                <p className="text-xs text-neutral-500">
                  {ord.items.map((i) => `${i.nameFr} (${i.size}×${i.quantity})`).join(', ')}
                </p>
                {ord.shippingAddress.coordinates && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${ord.shippingAddress.coordinates.lat},${ord.shippingAddress.coordinates.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-[11px] font-semibold text-[#1F4FD8] underline"
                  >
                    Point GPS livreur : {ord.shippingAddress.coordinates.lat.toFixed(5)},{' '}
                    {ord.shippingAddress.coordinates.lng.toFixed(5)}
                  </a>
                )}
              </div>
              <div className="flex items-center gap-4">
                <span className="font-bold tabular-nums">
                  {formatPrice(ord.totalFcfa, 'FCFA')}
                </span>
                <select
                  value={ord.status}
                  onChange={(e) => handleOrderStatus(ord.id, e.target.value as OrderStatus)}
                  className="h-9 px-2.5 border border-neutral-300 bg-white text-xs font-bold uppercase"
                >
                  <option value="en_attente">En attente</option>
                  <option value="payee">Payée</option>
                  <option value="expediee">Expédiée</option>
                  <option value="livree">Livrée</option>
                  <option value="annulee">Annulée</option>
                </select>
              </div>
            </div>
          ))}
        </TabsContent>

        {/* Tab 3: Restock Alerts */}
        <TabsContent value="alertes">
          {restockAlerts.length === 0 ? (
            <div className="border border-neutral-200 p-10 text-center text-sm text-neutral-500">
              Aucune inscription « Me prévenir quand disponible » pour le moment.
            </div>
          ) : (
            <div className="border border-neutral-200 divide-y divide-neutral-200">
              {restockAlerts.map((al) => (
                <div key={al.id} className="p-4 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <p className="font-bold flex items-center gap-2">
                      <Bell className="h-3.5 w-3.5 text-[#E10600]" />
                      <span>{al.email}</span>
                    </p>
                    <p className="text-xs text-neutral-500">
                      {al.productName} · Taille {al.size}
                    </p>
                  </div>
                  <Button
                    variant={al.notified ? 'subtle' : 'outline'}
                    size="sm"
                    disabled={al.notified}
                    onClick={async () => {
                      await fetch('/api/admin', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          action: 'mark_restock_notified',
                          alertId: al.id,
                        }),
                      });
                      loadAdmin();
                    }}
                  >
                    {al.notified ? 'Notifié' : 'Marquer notifié'}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Tab 4: Promos & Announcement Banner */}
        <TabsContent value="promos" className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <form onSubmit={handleSaveBanner} className="border border-neutral-200 p-6 space-y-4">
            <h3 className="font-display text-base font-extrabold uppercase">
              Bannière d’annonce (Haut du site)
            </h3>
            <div>
              <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
                Texte Français
              </label>
              <Input value={bannerFr} onChange={(e) => setBannerFr(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
                Texte Anglais
              </label>
              <Input value={bannerEn} onChange={(e) => setBannerEn(e.target.value)} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Afficher la bannière</span>
              <Switch checked={bannerActive} onCheckedChange={setBannerActive} />
            </div>
            <Button type="submit">Mettre à jour la bannière</Button>
          </form>

          <div className="border border-neutral-200 p-6 space-y-4">
            <h3 className="font-display text-base font-extrabold uppercase flex items-center gap-2">
              <Tag className="h-4 w-4" />
              <span>Codes Promo</span>
            </h3>
            <form onSubmit={handleCreatePromo} className="flex gap-2">
              <Input
                required
                value={newPromoCode}
                onChange={(e) => setNewPromoCode(e.target.value)}
                placeholder="CODE (ex: ABIDJAN20)"
                className="uppercase"
              />
              <Input
                type="number"
                min={1}
                max={90}
                value={newPromoPct}
                onChange={(e) => setNewPromoPct(Number(e.target.value))}
                className="w-24"
              />
              <Button type="submit">Créer</Button>
            </form>
            <div className="divide-y divide-neutral-200 border-t border-neutral-200">
              {promoCodes.map((p) => (
                <div key={p.code} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <span className="font-mono font-bold">{p.code}</span>
                    <span className="text-neutral-500 ml-2">-{p.discountPercent}%</span>
                  </div>
                  <Switch
                    checked={p.active}
                    onCheckedChange={() => handleTogglePromo(p.code)}
                  />
                </div>
              ))}
            </div>
          </div>
        </TabsContent>

        {/* Tab 5: Customers */}
        <TabsContent value="clients">
          {customers.length === 0 ? (
            <div className="border border-neutral-200 p-10 text-center text-sm text-neutral-500">
              Aucun compte client inscrit pour le moment.
            </div>
          ) : (
            <div className="border border-neutral-200 divide-y divide-neutral-200">
              {customers.map((c) => (
                <div key={c.id} className="p-4 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-bold">{c.fullName}</p>
                    <p className="text-xs text-neutral-500">
                      {c.email} {c.zodiacSign ? `· Signe: ${c.zodiacSign}` : ''}
                    </p>
                  </div>
                  <span className="text-xs text-neutral-400">
                    {new Date(c.createdAt).toLocaleDateString('fr-FR')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
