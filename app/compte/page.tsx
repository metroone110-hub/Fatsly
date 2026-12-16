'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogOut, MapPin, Package, Plus, Trash2, User } from 'lucide-react';
import { useStore } from '@/lib/store-context';
import {
  addFirebaseUserAddress,
  deleteFirebaseUserAccount,
  deleteFirebaseUserAddress,
  firebaseLogOut,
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
  const { currency, favorites, products } = useStore();
  const [orders, setOrders] = useState<Order[]>([]);

  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone || '');
  const [zodiacSign, setZodiacSign] = useState(user.zodiacSign || '');
  const [notifyDrops, setNotifyDrops] = useState(user.notifyDrops);
  const [notifyOrders, setNotifyOrders] = useState(user.notifyOrders);

  const [addrLabel, setAddrLabel] = useState('Domicile');
  const [addrCity, setAddrCity] = useState('Abidjan');
  const [addrCommune, setAddrCommune] = useState('');
  const [addrStreet, setAddrStreet] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    fetch('/api/orders')
      .then((r) => (r.ok ? r.json() : { orders: [] }))
      .then((d) => setOrders(d.orders || []))
      .catch(() => {});
  }, [user.id]);

  const userSign = getSignBySlug(user.zodiacSign);
  const favProducts = products.filter((p) => favorites.includes(p.id));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authProvider === 'firebase') {
      try {
        await updateFirebaseUserProfile(user.id, {
          fullName,
          phone,
          zodiacSign,
          notifyDrops,
          notifyOrders,
        });
        setUser(
          { ...user, fullName, phone, zodiacSign, notifyDrops, notifyOrders },
          'firebase'
        );
        toast.success('Profil mis à jour.');
      } catch {
        toast.error('Impossible de mettre à jour le profil.');
      }
      return;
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
    if (res.ok) {
      setUser(data.user, 'local');
      toast.success('Profil mis à jour.');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authProvider === 'firebase') {
      try {
        const created = await addFirebaseUserAddress(user.id, fullName, phone, {
          label: addrLabel,
          city: addrCity,
          commune: addrCommune,
          street: addrStreet,
          country: 'Côte d’Ivoire',
        });
        setUser(
          { ...user, addresses: [...user.addresses, created] },
          'firebase'
        );
        setAddrCommune('');
        setAddrStreet('');
        toast.success('Adresse ajoutée.');
      } catch {
        toast.error('Erreur lors de l’ajout.');
      }
      return;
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
    if (res.ok) {
      setUser(data.user, 'local');
      setAddrCommune('');
      setAddrStreet('');
      toast.success('Adresse ajoutée.');
    }
  };

  const handleDeleteAddress = async (addressId: string) => {
    if (authProvider === 'firebase') {
      await deleteFirebaseUserAddress(user.id, addressId);
      setUser(
        { ...user, addresses: user.addresses.filter((a) => a.id !== addressId) },
        'firebase'
      );
      return;
    }

    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_address', addressId }),
    });
    const data = await res.json();
    if (res.ok) setUser(data.user, 'local');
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
        setUser(null, null);
        toast.success('Compte supprimé.');
        router.push('/');
      } catch {
        toast.error('Reconnectez-vous avec Google avant de supprimer le compte.');
      }
      return;
    }

    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_account' }),
    });
    if (res.ok) {
      setUser(null, null);
      toast.success('Compte supprimé.');
      router.push('/');
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 lg:py-20">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-neutral-200 mb-10">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#1F4FD8]">
            Espace personnel
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold uppercase tracking-tight mt-1">
            Bonjour, {user.fullName}
          </h1>
          {userSign && (
            <p className="text-sm text-neutral-600 mt-2">
              Signe enregistré : <span className="font-bold text-[#0A0A0A]">{userSign.nameFr}</span>{' '}
              —{' '}
              <Link href={`/signes/${userSign.slug}`} className="underline text-[#E10600]">
                Voir ma capsule {userSign.number}
              </Link>
            </p>
          )}
        </div>
        <Button variant="outline" onClick={handleLogout}>
          <LogOut className="h-4 w-4" />
          <span>Déconnexion</span>
        </Button>
      </div>

      <Tabs defaultValue="profil">
        <TabsList>
          <TabsTrigger value="profil">Informations & Préférences</TabsTrigger>
          <TabsTrigger value="commandes">Mes Commandes ({orders.length})</TabsTrigger>
          <TabsTrigger value="adresses">Adresses ({user.addresses.length})</TabsTrigger>
          <TabsTrigger value="favoris">Favoris ({favProducts.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="profil" className="max-w-xl space-y-8">
          <form onSubmit={handleSaveProfile} className="space-y-4">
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

          <div className="pt-8 border-t border-neutral-200 space-y-3">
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
                    {ord.items.length} article(s) — Statut :{' '}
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
                      <span>Suivre</span>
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
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-neutral-600">
              {favProducts.length} pièce(s) enregistrée(s).
            </p>
            <Button asChild variant="outline" size="sm">
              <Link href="/favoris">Ouvrir la page Favoris</Link>
            </Button>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function ComptePage() {
  const { user, authProvider, setUser } = useStore();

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
