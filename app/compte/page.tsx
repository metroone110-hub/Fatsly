'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Compass,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  Package,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { useStore } from '@/lib/store-context';
import {
  addFirebaseUserAddress,
  auth,
  deleteFirebaseUserAccount,
  deleteFirebaseUserAddress,
  firebaseLogOut,
  FirebaseOrderSummary,
  subscribeFirebaseOrders,
  updateFirebaseUserProfile,
} from '@/lib/firebase';
import { ZODIAC_SIGNS, getSignBySlug } from '@/lib/zodiac-data';
import { formatPrice } from '@/lib/i18n';
import { Order, UserProfile } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';

function CompteDashboard({
  user,
  authProvider,
  setUser,
}: {
  user: UserProfile;
  authProvider: 'firebase' | 'local' | null;
  setUser: (u: UserProfile | null, provider?: 'firebase' | 'local' | null) => void;
}) {
  const router = useRouter();
  const { currency, favorites, products, toggleFavorite } = useStore();
  const [serverOrders, setServerOrders] = useState<Order[]>([]);
  const [fbOrders, setFbOrders] = useState<FirebaseOrderSummary[]>([]);

  const [fullNameState, setFullName] = useState<string | null>(null);
  const [phoneState, setPhone] = useState<string | null>(null);
  const [zodiacSignState, setZodiacSign] = useState<string | null>(null);
  const [notifyDropsState, setNotifyDrops] = useState<boolean | null>(null);
  const [notifyOrdersState, setNotifyOrders] = useState<boolean | null>(null);

  const fullName = fullNameState ?? user.fullName;
  const phone = phoneState ?? (user.phone || '');
  const zodiacSign = zodiacSignState ?? (user.zodiacSign || '');
  const notifyDrops = notifyDropsState ?? user.notifyDrops;
  const notifyOrders = notifyOrdersState ?? user.notifyOrders;

  // OTP email verification / password update via Brevo
  const [verifyOtpSent, setVerifyOtpSent] = useState(false);
  const [verifyChallenge, setVerifyChallenge] = useState('');
  const [verifyCode, setVerifyCode] = useState('');

  const [pwOtpSent, setPwOtpSent] = useState(false);
  const [pwChallenge, setPwChallenge] = useState('');
  const [pwCode, setPwCode] = useState('');
  const [pwNext, setPwNext] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);

  const [addrLabel, setAddrLabel] = useState('Domicile');
  const [addrCity, setAddrCity] = useState('Abidjan');
  const [addrCommune, setAddrCommune] = useState('');
  const [addrStreet, setAddrStreet] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const fetchOrders = useCallback(() => {
    fetch('/api/orders', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { orders: [] }))
      .then((d) => setServerOrders(d.orders || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchOrders();
    const onRealtime = (ev: Event) => {
      const detail = (ev as CustomEvent<{ type?: string }>).detail;
      if (detail?.type === 'order:created' || detail?.type === 'order:status_updated') {
        fetchOrders();
      }
    };
    window.addEventListener('fatsly-realtime-event', onRealtime);
    return () => window.removeEventListener('fatsly-realtime-event', onRealtime);
  }, [fetchOrders, user.id]);

  // Real-time Firestore orders strictly scoped to the active verified Firebase account
  useEffect(() => {
    const fbUid = authProvider === 'firebase' && auth.currentUser?.emailVerified ? auth.currentUser.uid : '';
    if (!fbUid) {
      Promise.resolve().then(() => setFbOrders([]));
      return;
    }
    const unsub = subscribeFirebaseOrders(fbUid, (rows) => {
      setFbOrders(rows);
    });
    return () => unsub();
  }, [authProvider, user.id]);

  const orders = React.useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        trackingCode: string;
        status: string;
        totalFcfa: number;
        itemCount: number;
      }
    >();
    for (const o of fbOrders) {
      map.set(o.orderId, {
        id: o.orderId,
        trackingCode: o.trackingCode,
        status: o.status,
        totalFcfa: o.totalFcfa,
        itemCount: o.itemCount,
      });
    }
    for (const o of serverOrders) {
      if (!map.has(o.id)) {
        map.set(o.id, {
          id: o.id,
          trackingCode: o.trackingCode,
          status: o.status,
          totalFcfa: o.totalFcfa,
          itemCount: o.items.length,
        });
      }
    }
    return Array.from(map.values());
  }, [fbOrders, serverOrders]);

  const userSign = getSignBySlug(user.zodiacSign);
  const favProducts = products.filter((p) => favorites.includes(p.id));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authProvider === 'firebase') {
      await updateFirebaseUserProfile(user.id, {
        fullName,
        phone,
        zodiacSign,
        notifyDrops,
        notifyOrders,
      }).catch(() => {});
    }

    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_profile',
        fullName,
        phone,
        zodiacSign,
        notifyDrops,
        notifyOrders,
      }),
    });
    const data = await res.json();
    if (res.ok && data.user) {
      setFullName(null);
      setPhone(null);
      setZodiacSign(null);
      setNotifyDrops(null);
      setNotifyOrders(null);
      setUser(
        {
          ...user,
          ...data.user,
          addresses: user.addresses.length > 0 ? user.addresses : data.user.addresses || [],
        },
        authProvider || 'local'
      );
      toast.success('Profil mis à jour.');
    } else {
      toast.error(data.error || 'Impossible de mettre à jour le profil.');
    }
  };

  const handleSendVerifyEmailOtp = async () => {
    setOtpBusy(true);
    try {
      const res = await fetch('/api/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: user.email,
          name: user.fullName,
          purpose: 'verify_email',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Envoi OTP impossible.');
        return;
      }
      setVerifyChallenge(data.challengeToken);
      setVerifyOtpSent(true);
      toast.success(`Code OTP envoyé à ${user.email} via Brevo.`);
    } catch {
      toast.error('Erreur réseau.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleConfirmVerifyEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpBusy(true);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify_email',
          otpChallengeToken: verifyChallenge,
          otpCode: verifyCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Code OTP invalide.');
        return;
      }
      setUser(data.user, 'local');
      setVerifyOtpSent(false);
      setVerifyCode('');
      toast.success('Adresse e-mail vérifiée via OTP.');
    } catch {
      toast.error('Erreur réseau.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleSendPwOtp = async () => {
    setOtpBusy(true);
    try {
      const res = await fetch('/api/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: user.email,
          name: user.fullName,
          purpose: 'reset_password',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Envoi OTP impossible.');
        return;
      }
      setPwChallenge(data.challengeToken);
      setPwOtpSent(true);
      toast.success(`Code OTP sécurité envoyé à ${user.email}.`);
    } catch {
      toast.error('Erreur réseau.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleConfirmPwOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpBusy(true);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'change_password_otp',
          otpChallengeToken: pwChallenge,
          otpCode: pwCode,
          newPassword: pwNext,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Modification impossible.');
        return;
      }
      setUser(data.user, 'local');
      setPwOtpSent(false);
      setPwCode('');
      setPwNext('');
      toast.success('Mot de passe mis à jour avec succès.');
    } catch {
      toast.error('Erreur réseau.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authProvider === 'firebase') {
      await addFirebaseUserAddress(user.id, fullName, phone, {
        label: addrLabel,
        city: addrCity,
        commune: addrCommune,
        street: addrStreet,
        country: 'Côte d’Ivoire',
      }).catch(() => null);
    }

    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'add_address',
        address: {
          label: addrLabel,
          city: addrCity,
          commune: addrCommune,
          street: addrStreet,
          country: 'Côte d’Ivoire',
        },
      }),
    });
    const data = await res.json();
    if (res.ok && data.user) {
      setUser(data.user, authProvider || 'local');
      setAddrCommune('');
      setAddrStreet('');
      toast.success('Adresse ajoutée.');
    } else {
      toast.error(data.error || 'Erreur lors de l’ajout.');
    }
  };

  const handleDeleteAddress = async (addressId: string) => {
    if (authProvider === 'firebase') {
      await deleteFirebaseUserAddress(user.id, addressId).catch(() => {});
    }

    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_address', addressId }),
    });
    const data = await res.json();
    if (res.ok && data.user) {
      setUser(data.user, authProvider || 'local');
    } else if (authProvider === 'firebase') {
      setUser(
        { ...user, addresses: user.addresses.filter((a) => a.id !== addressId) },
        'firebase'
      );
    }
  };

  const handleLogout = async () => {
    if (authProvider === 'firebase') {
      await firebaseLogOut();
    }
    await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    });
    setUser(null, null);
    router.push('/');
  };

  const handleDeleteAccount = async () => {
    if (authProvider === 'firebase') {
      try {
        await deleteFirebaseUserAccount(user.id);
      } catch {
        toast.error('Reconnectez-vous récemment avant de supprimer le compte Firebase.');
        return;
      }
    }

    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_account' }),
    });
    if (res.ok || authProvider === 'firebase') {
      setUser(null, null);
      toast.success('Compte supprimé.');
      router.push('/');
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 lg:py-20">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-neutral-200 mb-8">
        <div className="flex items-start gap-4">
          <div className="h-14 w-14 rounded-full bg-[#0A0A0A] text-white font-display text-lg font-extrabold flex items-center justify-center shrink-0">
            {user.fullName
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#1F4FD8]">
              Mon Profil Membre
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight mt-0.5">
              {user.fullName}
            </h1>
            {userSign && (
              <p className="text-sm text-neutral-600 mt-1">
                Signe : <span className="font-bold text-[#0A0A0A]">{userSign.symbol} {userSign.nameFr}</span>{' '}
                —{' '}
                <Link href={`/signes/${userSign.slug}`} className="underline text-[#E10600]">
                  Voir ma capsule {userSign.number}
                </Link>
              </p>
            )}
          </div>
        </div>
        <Button variant="outline" onClick={handleLogout}>
          <LogOut className="h-4 w-4" />
          <span>Déconnexion</span>
        </Button>
      </div>

      {/* Overview Cards displaying ALL user info cleanly */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
        <div className="border border-neutral-200 bg-[#F7F7F7] p-4 space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 flex items-center gap-1.5">
            <Mail className="h-3.5 w-3.5" />
            <span>Adresse e-mail</span>
          </p>
          <p className="text-sm font-bold truncate">{user.email}</p>
          <p className="text-[11px] font-semibold text-[#10B981] flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>
              {user.emailVerified
                ? authProvider === 'firebase'
                  ? 'Compte vérifié (Firebase)'
                  : 'Vérifié via OTP Brevo'
                : 'Non vérifié'}
            </span>
          </p>
        </div>

        <div className="border border-neutral-200 bg-[#F7F7F7] p-4 space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 flex items-center gap-1.5">
            <Phone className="h-3.5 w-3.5" />
            <span>Téléphone / WhatsApp</span>
          </p>
          <p className="text-sm font-bold">{user.phone || 'Non renseigné'}</p>
          <p className="text-[11px] text-neutral-500">Alertes livreur Abidjan</p>
        </div>

        <div className="border border-neutral-200 bg-[#F7F7F7] p-4 space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 flex items-center gap-1.5">
            <Compass className="h-3.5 w-3.5" />
            <span>Identité Zodiaque</span>
          </p>
          <p className="text-sm font-bold">
            {userSign ? `${userSign.number} · ${userSign.nameFr}` : 'À sélectionner'}
          </p>
          <p className="text-[11px] text-neutral-500">
            Membre depuis {new Date(user.createdAt).toLocaleDateString('fr-FR')}
          </p>
        </div>

        <div className="border border-neutral-200 bg-[#F7F7F7] p-4 space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 flex items-center gap-1.5">
            <Package className="h-3.5 w-3.5" />
            <span>Activité</span>
          </p>
          <p className="text-sm font-bold">{orders.length} commande(s) · {user.addresses.length} adresse(s)</p>
          <p className="text-[11px] text-neutral-500">{favProducts.length} favori(s)</p>
        </div>
      </div>

      <Tabs defaultValue="profil">
        <TabsList>
          <TabsTrigger value="profil">Informations & Sécurité</TabsTrigger>
          <TabsTrigger value="commandes">Mes Commandes ({orders.length})</TabsTrigger>
          <TabsTrigger value="adresses">Adresses ({user.addresses.length})</TabsTrigger>
          <TabsTrigger value="favoris">Favoris ({favProducts.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="profil" className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form onSubmit={handleSaveProfile} className="lg:col-span-6 space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                Nom complet
              </label>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                Email
              </label>
              <Input value={user.email} disabled className="bg-neutral-100" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                Téléphone
              </label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+225..." />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                Mon signe astrologique
              </label>
              <select
                value={zodiacSign}
                onChange={(e) => setZodiacSign(e.target.value)}
                className="w-full h-11 px-3 border border-neutral-300 bg-white text-sm"
              >
                <option value="">Non renseigné</option>
                {ZODIAC_SIGNS.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.number} · {s.nameFr}
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-4 space-y-3 border-t border-neutral-200">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Alertes nouveaux drops & réassorts</span>
                <Switch checked={notifyDrops} onCheckedChange={setNotifyDrops} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Notifications suivi de commande</span>
                <Switch checked={notifyOrders} onCheckedChange={setNotifyOrders} />
              </div>
            </div>

            <Button type="submit" size="lg">
              Enregistrer les modifications
            </Button>
          </form>

          <div className="lg:col-span-6 space-y-6">
            {/* Brevo OTP Verification & Password Security */}
            {authProvider !== 'firebase' && (
              <div className="border border-neutral-200 p-6 bg-[#F7F7F7] space-y-5">
                <div className="space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-[#E10600]" />
                    <span>Sécurité & Codes OTP Brevo</span>
                  </p>
                  <p className="text-xs text-neutral-600">
                    Protégez votre compte par vérification à 6 chiffres envoyée sur {user.email}.
                  </p>
                </div>

                {!user.emailVerified && (
                  <div className="p-4 bg-white border border-neutral-200 space-y-3">
                    <p className="text-xs font-bold text-[#0A0A0A]">
                      Vérifier votre adresse e-mail par OTP Brevo
                    </p>
                    {verifyOtpSent ? (
                      <form onSubmit={handleConfirmVerifyEmailOtp} className="flex gap-2">
                        <Input
                          required
                          maxLength={6}
                          value={verifyCode}
                          onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="000000"
                          className="font-mono text-center tracking-widest"
                        />
                        <Button type="submit" disabled={otpBusy}>
                          Valider
                        </Button>
                      </form>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={otpBusy}
                        onClick={() => void handleSendVerifyEmailOtp()}
                      >
                        Envoyer le code OTP Brevo
                      </Button>
                    )}
                  </div>
                )}

                <div className="p-4 bg-white border border-neutral-200 space-y-3">
                  <p className="text-xs font-bold text-[#0A0A0A]">
                    Modifier mon mot de passe (avec OTP Brevo)
                  </p>
                  {pwOtpSent ? (
                    <form onSubmit={handleConfirmPwOtp} className="space-y-2.5">
                      <Input
                        required
                        maxLength={6}
                        value={pwCode}
                        onChange={(e) => setPwCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="Code OTP à 6 chiffres"
                        className="font-mono text-center tracking-widest"
                      />
                      <Input
                        type="password"
                        required
                        minLength={6}
                        value={pwNext}
                        onChange={(e) => setPwNext(e.target.value)}
                        placeholder="Nouveau mot de passe (6+ car.)"
                      />
                      <Button type="submit" size="sm" disabled={otpBusy}>
                        Confirmer le nouveau mot de passe
                      </Button>
                    </form>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={otpBusy}
                      onClick={() => void handleSendPwOtp()}
                    >
                      Recevoir un code OTP pour changer
                    </Button>
                  )}
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-neutral-200 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-widest text-[#E10600]">
                Zone sensible
              </h3>
              {confirmDelete ? (
                <div className="flex items-center gap-3">
                  <Button variant="accent" size="sm" onClick={handleDeleteAccount}>
                    Confirmer la suppression définitive
                  </Button>
                  <Button variant="subtle" size="sm" onClick={() => setConfirmDelete(false)}>
                    Annuler
                  </Button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmDelete(true)}
                  className="text-xs font-semibold text-neutral-500 hover:text-[#E10600] underline cursor-pointer"
                >
                  Supprimer mon compte
                </button>
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="commandes" className="space-y-4">
          {orders.length === 0 ? (
            <p className="text-sm text-neutral-500 py-8">
              Aucune commande passée pour l’instant.
            </p>
          ) : (
            orders.map((ord) => (
              <div
                key={ord.id}
                className="border border-neutral-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <p className="font-mono text-xs text-neutral-500">
                    {ord.id} · {ord.trackingCode}
                  </p>
                  <p className="font-bold text-sm mt-1">
                    {ord.itemCount} article(s) — Statut :{' '}
                    <span className="uppercase">{ord.status.replace('_', ' ')}</span>
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-bold tabular-nums">
                    {formatPrice(ord.totalFcfa, currency)}
                  </span>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/suivi?code=${ord.trackingCode}`}>
                      <Package className="h-3.5 w-3.5" />
                      <span>Suivre en direct</span>
                    </Link>
                  </Button>
                </div>
              </div>
            ))
          )}
        </TabsContent>

        <TabsContent value="adresses" className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-4">
            {user.addresses.length === 0 ? (
              <p className="text-sm text-neutral-500">Aucune adresse enregistrée.</p>
            ) : (
              user.addresses.map((a) => (
                <div key={a.id} className="border border-neutral-200 p-4 flex justify-between items-start">
                  <div className="space-y-1 text-sm">
                    <p className="font-bold flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" />
                      <span>{a.label}</span>
                    </p>
                    <p>{a.street}</p>
                    <p className="text-neutral-500">
                      {a.commune ? `${a.commune}, ` : ''}
                      {a.city}, {a.country}
                    </p>
                  </div>
                  <button
                    onClick={() => handleDeleteAddress(a.id)}
                    aria-label="Supprimer l’adresse"
                    className="text-neutral-400 hover:text-[#E10600] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleAddAddress} className="border border-neutral-200 p-6 space-y-3 h-fit">
            <h3 className="font-display text-base font-bold uppercase flex items-center gap-2">
              <Plus className="h-4 w-4" />
              <span>Ajouter une adresse</span>
            </h3>
            <Input
              value={addrLabel}
              onChange={(e) => setAddrLabel(e.target.value)}
              placeholder="Libellé (Domicile, Bureau)"
            />
            <Input
              required
              value={addrCity}
              onChange={(e) => setAddrCity(e.target.value)}
              placeholder="Ville (Abidjan...)"
            />
            <Input
              value={addrCommune}
              onChange={(e) => setAddrCommune(e.target.value)}
              placeholder="Commune / Quartier"
            />
            <Input
              required
              value={addrStreet}
              onChange={(e) => setAddrStreet(e.target.value)}
              placeholder="Rue & repère"
            />
            <Button type="submit" className="w-full">
              Enregistrer l’adresse
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="favoris">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
            <div>
              <p className="text-sm font-semibold text-[#0A0A0A]">
                {favProducts.length} pièce(s) enregistrée(s) sur votre compte.
              </p>
              <p className="text-xs text-[#10B981] flex items-center gap-1 mt-0.5">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Visibles uniquement par {user.email} (sync temps réel)</span>
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/favoris">Ouvrir la page Favoris</Link>
            </Button>
          </div>

          {favProducts.length === 0 ? (
            <div className="border border-neutral-200 p-10 text-center text-sm text-neutral-500">
              Aucun favori enregistré sur ce compte pour le moment.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {favProducts.map((product) => (
                <div
                  key={product.id}
                  className="border border-neutral-200 bg-white p-4 flex flex-col justify-between gap-3"
                >
                  <Link href={`/produit/${product.slug}`} className="space-y-2 group">
                    <div className="relative aspect-[4/3] bg-[#F7F7F7] overflow-hidden flex items-center justify-center">
                      {product.images[0] ? (
                        <Image
                          src={product.images[0]}
                          alt={product.nameFr}
                          fill
                          sizes="(max-width: 640px) 100vw, 33vw"
                          referrerPolicy="no-referrer"
                          className="object-contain p-3 group-hover:scale-105 transition-transform"
                        />
                      ) : (
                        <span className="font-display text-2xl font-extrabold text-neutral-300">
                          {product.signNumber || 'FS'}
                        </span>
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#0A0A0A] group-hover:underline">
                        {product.nameFr}
                      </p>
                      <p className="text-xs text-neutral-600 tabular-nums mt-0.5">
                        {formatPrice(product.priceFcfa, currency)}
                      </p>
                    </div>
                  </Link>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => toggleFavorite(product.id)}
                    className="w-full text-xs"
                  >
                    Retirer des favoris
                  </Button>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function ComptePage() {
  const { user, authProvider, authReady, setUser } = useStore();

  if (!authReady) {
    return (
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 lg:py-24 space-y-6 animate-pulse">
        <div className="h-8 w-64 bg-neutral-200" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="h-24 bg-neutral-100 border border-neutral-200" />
          <div className="h-24 bg-neutral-100 border border-neutral-200" />
          <div className="h-24 bg-neutral-100 border border-neutral-200" />
          <div className="h-24 bg-neutral-100 border border-neutral-200" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-[600px] mx-auto px-5 py-24 text-center space-y-5">
        <User className="h-10 w-10 text-neutral-300 mx-auto" strokeWidth={1.25} />
        <h1 className="font-display text-3xl font-extrabold uppercase">
          Connectez-vous à votre espace
        </h1>
        <p className="text-sm text-neutral-600">
          Suivez vos commandes, gérez vos adresses et personnalisez votre signe astrologique.
        </p>
        <Button asChild size="lg">
          <Link href="/connexion">Connexion / Inscription</Link>
        </Button>
      </div>
    );
  }

  return (
    <CompteDashboard
      key={user.id}
      user={user}
      authProvider={authProvider}
      setUser={setUser}
    />
  );
}
