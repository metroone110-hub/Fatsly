'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CreditCard, Lock, MapPin, Smartphone, Truck } from 'lucide-react';
import { useStore } from '@/lib/store-context';
import { formatPrice } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MobileMoneyProvider, PaymentMethod, ShippingCoordinates } from '@/lib/types';
import { MobileMoneyBadge } from '@/components/PaymentLogos';
import { DeliveryMapPicker } from '@/components/DeliveryMapPicker';
import { TurnstileWidget } from '@/components/TurnstileWidget';
import { recordFirebaseOrderSummary } from '@/lib/firebase';
import { toast } from 'sonner';

export default function CheckoutPage() {
  const router = useRouter();
  const {
    locale,
    currency,
    cart,
    promoCode,
    promoDiscountPercent,
    clearCart,
    user,
    setUser,
  } = useStore();

  const [fullNameState, setFullName] = useState<string | null>(null);
  const [emailState, setEmail] = useState<string | null>(null);
  const [phoneState, setPhone] = useState<string | null>(null);
  const [countryState, setCountry] = useState<string | null>(null);
  const [cityState, setCity] = useState<string | null>(null);
  const [communeState, setCommune] = useState<string | null>(null);
  const [streetState, setStreet] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [showMapPicker, setShowMapPicker] = useState(true);
  const [coordinates, setCoordinates] = useState<ShippingCoordinates | undefined>(undefined);
  const [turnstileToken, setTurnstileToken] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('mobile_money');
  const [mobileProvider, setMobileProvider] = useState<MobileMoneyProvider>('wave');
  const [createAccount, setCreateAccount] = useState(false);
  const [accountPassword, setAccountPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const defaultAddr = user?.addresses?.find((a) => a.isDefault) || user?.addresses?.[0];
  const fullName = fullNameState ?? (user?.fullName || '');
  const email = emailState ?? (user?.email || '');
  const phone = phoneState ?? (user?.phone || '');
  const country = countryState ?? (defaultAddr?.country || 'Côte d’Ivoire');
  const city = cityState ?? (defaultAddr?.city || 'Abidjan');
  const commune = communeState ?? (defaultAddr?.commune || 'Cocody');
  const street = streetState ?? (defaultAddr?.street || '');

  const subtotal = cart.reduce((s, i) => s + i.priceFcfa * i.quantity, 0);
  const discount = Math.round((subtotal * promoDiscountPercent) / 100);
  const afterDiscount = Math.max(0, subtotal - discount);

  let shipping = 0;
  if (afterDiscount > 0 && afterDiscount < 50000) {
    if (country.toLowerCase().includes('ivoire')) {
      shipping = city.toLowerCase().includes('abidjan') ? 2000 : 4000;
    } else {
      shipping = 12000;
    }
  }
  const total = afterDiscount + shipping;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.error('Votre panier est vide.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart,
          promoCode: promoCode || undefined,
          paymentMethod,
          mobileProvider:
            mobileProvider === 'wave'
              ? 'Wave'
              : mobileProvider === 'orange'
                ? 'Orange Money'
                : mobileProvider === 'mtn'
                  ? 'MTN MoMo'
                  : 'Moov Money',
          shippingAddress: {
            fullName,
            email,
            phone,
            country,
            city,
            commune,
            street,
            notes,
            coordinates,
          },
          turnstileToken: turnstileToken || undefined,
          createAccountPassword: createAccount ? accountPassword : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Impossible de finaliser la commande.');
        return;
      }

      if (data.createdUser) {
        setUser(data.createdUser, 'local');
      }

      if (data.order) {
        void recordFirebaseOrderSummary(data.order).catch(() => {});
      }

      clearCart();
      if (data.redirectUrl) {
        window.location.assign(data.redirectUrl);
        return;
      }

      router.push(
        `/confirmation?order=${encodeURIComponent(data.order.id)}&tracking=${encodeURIComponent(
          data.order.trackingCode
        )}`
      );
    } catch {
      toast.error('Erreur réseau lors du paiement.');
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-[900px] mx-auto px-5 py-24 text-center space-y-4">
        <h1 className="font-display text-3xl font-extrabold uppercase">Votre panier est vide</h1>
        <p className="text-sm text-neutral-600">
          Ajoutez un article disponible (par exemple nos accessoires test) pour tester le paiement.
        </p>
        <Button asChild>
          <Link href="/collection?category=casquettes">Voir les articles disponibles</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-10 lg:py-16">
      <div className="pb-6 border-b border-neutral-200 mb-10 flex items-center justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#1F4FD8]">
            Paiement sécurisé
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight mt-1">
            Finaliser la commande
          </h1>
        </div>
        <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500">
          <Lock className="h-3.5 w-3.5" />
          <span>Connexion chiffrée HTTPS</span>
        </span>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left: Shipping & Payment */}
        <div className="lg:col-span-7 space-y-10">
          {/* 1. Coordonnées & Livraison */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 pb-2">
              <h2 className="font-display text-lg font-extrabold uppercase">
                01. Adresse de livraison
              </h2>
              <button
                type="button"
                onClick={() => setShowMapPicker((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider px-3 py-1.5 border border-[#0A0A0A] bg-white hover:bg-[#0A0A0A] hover:text-white transition-colors cursor-pointer"
              >
                <MapPin className="h-3.5 w-3.5 text-[#E10600]" />
                <span>
                  {showMapPicker
                    ? 'Masquer la carte'
                    : coordinates
                      ? 'Repère GPS enregistré · Modifier'
                      : 'Choisir sur Google Maps'}
                </span>
              </button>
            </div>

            {showMapPicker && (
              <DeliveryMapPicker
                locale={locale}
                selectedCoordinates={coordinates}
                onSelectLocation={(loc) => {
                  setStreet(loc.street);
                  if (loc.commune) setCommune(loc.commune);
                  if (loc.city) setCity(loc.city);
                  if (loc.country) {
                    if (loc.country.toLowerCase().includes('ivoire') || loc.country.toLowerCase().includes('ivory')) {
                      setCountry('Côte d’Ivoire');
                    } else if (loc.country.toLowerCase().includes('sénégal') || loc.country.toLowerCase().includes('senegal')) {
                      setCountry('Sénégal');
                    } else if (loc.country.toLowerCase().includes('france')) {
                      setCountry('France');
                    } else {
                      setCountry('Autre (International)');
                    }
                  }
                  setCoordinates(loc.coordinates);
                }}
              />
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                  Nom complet *
                </label>
                <Input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ex: Konan Kouassi"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                  Email (confirmation) *
                </label>
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="vous@exemple.com"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                  Téléphone / WhatsApp *
                </label>
                <Input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+225 07 00 00 00 00"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                  Pays *
                </label>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full h-11 px-3 border border-neutral-300 bg-white text-sm focus:outline-none focus:border-[#0A0A0A]"
                >
                  <option value="Côte d’Ivoire">Côte d’Ivoire</option>
                  <option value="Sénégal">Sénégal</option>
                  <option value="France">France</option>
                  <option value="Autre (International)">Autre (International)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                  Ville *
                </label>
                <Input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Abidjan, Yamoussoukro, Bouaké..."
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                  Commune / Quartier
                </label>
                <Input
                  value={commune}
                  onChange={(e) => setCommune(e.target.value)}
                  placeholder="Cocody, Marcory, Plateau..."
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                Adresse précise / Point de repère *
              </label>
              <Input
                required
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                placeholder="Rue, immeuble, repère de livraison"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                Instructions livreur (optionnel)
              </label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Appeler 15 min avant arrivée"
              />
            </div>

            {!user && (
              <div className="p-4 bg-[#F7F7F7] border border-neutral-200 space-y-3">
                <label className="flex items-center gap-2.5 text-sm font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createAccount}
                    onChange={(e) => setCreateAccount(e.target.checked)}
                    className="h-4 w-4 accent-[#0A0A0A]"
                  />
                  <span>Créer un compte client après cet achat (suivi simplifié)</span>
                </label>
                {createAccount && (
                  <Input
                    type="password"
                    required
                    minLength={6}
                    value={accountPassword}
                    onChange={(e) => setAccountPassword(e.target.value)}
                    placeholder="Choisir un mot de passe (6+ caractères)"
                    className="bg-white"
                  />
                )}
              </div>
            )}
          </section>

          {/* 2. Moyen de paiement */}
          <section className="space-y-4">
            <h2 className="font-display text-lg font-extrabold uppercase border-b border-neutral-200 pb-2">
              02. Moyen de paiement
            </h2>

            <div className="space-y-3">
              {/* Mobile Money */}
              <div
                onClick={() => setPaymentMethod('mobile_money')}
                className={`p-4 border cursor-pointer transition-colors ${
                  paymentMethod === 'mobile_money'
                    ? 'border-[#0A0A0A] bg-[#F7F7F7]'
                    : 'border-neutral-200 bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Smartphone className="h-5 w-5 text-[#1F4FD8]" />
                    <div>
                      <p className="text-sm font-bold">Mobile Money Côte d’Ivoire</p>
                      <p className="text-xs text-neutral-500">
                        Wave, Orange Money, MTN MoMo, Moov Money (via CinetPay / PayDunya)
                      </p>
                    </div>
                  </div>
                  <input
                    type="radio"
                    checked={paymentMethod === 'mobile_money'}
                    onChange={() => setPaymentMethod('mobile_money')}
                    className="accent-[#0A0A0A]"
                  />
                </div>

                {paymentMethod === 'mobile_money' && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-4 mt-4 border-t border-neutral-200">
                    {(['wave', 'orange', 'mtn', 'moov'] as const).map((prov) => (
                      <button
                        type="button"
                        key={prov}
                        onClick={(e) => {
                          e.stopPropagation();
                          setMobileProvider(prov);
                        }}
                        className={`py-2 px-3 border flex items-center justify-center transition-colors cursor-pointer ${
                          mobileProvider === prov
                            ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                            : 'bg-white text-[#0A0A0A] border-neutral-300 hover:border-[#0A0A0A]'
                        }`}
                      >
                        <MobileMoneyBadge provider={prov} size="sm" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Stripe Card */}
              <div
                onClick={() => setPaymentMethod('stripe')}
                className={`p-4 border cursor-pointer transition-colors ${
                  paymentMethod === 'stripe'
                    ? 'border-[#0A0A0A] bg-[#F7F7F7]'
                    : 'border-neutral-200 bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <CreditCard className="h-5 w-5 text-[#0A0A0A]" />
                    <div>
                      <p className="text-sm font-bold">Carte bancaire (Stripe)</p>
                      <p className="text-xs text-neutral-500">
                        Visa, Mastercard, Apple Pay — Paiement international sécurisé
                      </p>
                    </div>
                  </div>
                  <input
                    type="radio"
                    checked={paymentMethod === 'stripe'}
                    onChange={() => setPaymentMethod('stripe')}
                    className="accent-[#0A0A0A]"
                  />
                </div>
              </div>

              {/* Cash on Delivery */}
              <div
                onClick={() => setPaymentMethod('cod')}
                className={`p-4 border cursor-pointer transition-colors ${
                  paymentMethod === 'cod'
                    ? 'border-[#0A0A0A] bg-[#F7F7F7]'
                    : 'border-neutral-200 bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Truck className="h-5 w-5 text-[#E10600]" />
                    <div>
                      <p className="text-sm font-bold">Paiement à la livraison</p>
                      <p className="text-xs text-neutral-500">
                        Réglez en espèces ou Wave au livreur à réception (Abidjan)
                      </p>
                    </div>
                  </div>
                  <input
                    type="radio"
                    checked={paymentMethod === 'cod'}
                    onChange={() => setPaymentMethod('cod')}
                    className="accent-[#0A0A0A]"
                  />
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right: Order Summary */}
        <div className="lg:col-span-5">
          <div className="border border-neutral-200 p-6 sm:p-8 bg-[#F7F7F7] space-y-6 lg:sticky lg:top-28">
            <h2 className="font-display text-lg font-extrabold uppercase border-b border-neutral-300 pb-3">
              Récapitulatif ({cart.reduce((s, i) => s + i.quantity, 0)} articles)
            </h2>

            <div className="space-y-4 max-h-72 overflow-y-auto pr-1">
              {cart.map((item) => (
                <div
                  key={`${item.productId}-${item.size}-${item.color}`}
                  className="flex justify-between gap-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-[#0A0A0A]">
                      {locale === 'fr' ? item.nameFr : item.nameEn} × {item.quantity}
                    </p>
                    <p className="text-xs text-neutral-500">
                      {item.size} · {item.color}
                    </p>
                  </div>
                  <span className="font-bold tabular-nums shrink-0">
                    {formatPrice(item.priceFcfa * item.quantity, currency)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2 text-sm pt-4 border-t border-neutral-300">
              <div className="flex justify-between">
                <span className="text-neutral-600">Sous-total</span>
                <span className="tabular-nums">{formatPrice(subtotal, currency)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-[#E10600]">
                  <span>Remise {promoCode}</span>
                  <span className="tabular-nums">-{formatPrice(discount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-neutral-600">Livraison ({city})</span>
                <span className="tabular-nums">
                  {shipping === 0 ? 'Offerte' : formatPrice(shipping, currency)}
                </span>
              </div>
              <div className="flex justify-between text-lg font-extrabold pt-3 border-t border-neutral-300">
                <span>Total à payer</span>
                <span className="tabular-nums">{formatPrice(total, currency)}</span>
              </div>
            </div>

            <TurnstileWidget onToken={setTurnstileToken} />

            <Button type="submit" disabled={submitting} size="lg" className="w-full">
              {submitting ? 'Traitement en cours...' : `Confirmer & Payer · ${formatPrice(total, currency)}`}
            </Button>

            <p className="text-[11px] text-neutral-500 leading-relaxed text-center">
              En confirmant, vous acceptez nos{' '}
              <Link href="/cgv" className="underline">
                conditions générales de vente
              </Link>
              . Un email de confirmation vous est transmis immédiatement.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
