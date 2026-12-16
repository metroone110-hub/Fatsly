'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useStore } from '@/lib/store-context';
import { signInWithGoogle, syncFirebaseUserProfile } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ZODIAC_SIGNS } from '@/lib/zodiac-data';
import { TurnstileWidget } from '@/components/TurnstileWidget';
import { toast } from 'sonner';

export default function ConnexionPage() {
  const router = useRouter();
  const { setUser } = useStore();

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);

  // Register state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regSign, setRegSign] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [loginTurnstile, setLoginTurnstile] = useState('');
  const [regTurnstile, setRegTurnstile] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'login',
          email: loginEmail,
          password: loginPassword,
          rememberMe,
          turnstileToken: loginTurnstile || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Connexion impossible.');
      } else {
        setUser(data.user, 'local');
        toast.success('Bon retour chez FATSLY.');
        router.push('/compte');
      }
    } catch {
      toast.error('Erreur réseau.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'register',
          fullName: regName,
          email: regEmail,
          password: regPassword,
          zodiacSign: regSign || undefined,
          acceptedTerms,
          turnstileToken: regTurnstile || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Inscription impossible.');
      } else {
        setUser(data.user, 'local');
        toast.success('Compte FATSLY créé.');
        router.push('/compte');
      }
    } catch {
      toast.error('Erreur réseau.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleOAuth = async () => {
    setLoading(true);
    try {
      const credential = await signInWithGoogle();
      const profile = await syncFirebaseUserProfile(credential.user);
      setUser(profile, 'firebase');
      toast.success(`Bienvenue ${profile.fullName}`);
      router.push('/compte');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        toast.info('Connexion Google annulée.');
      } else {
        toast.error('Impossible de finaliser la connexion Google.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[540px] mx-auto px-5 py-14 lg:py-24">
      <div className="mb-8 space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E10600]">
          Espace membre
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight">
          Compte FATSLY
        </h1>
      </div>

      <div className="border border-neutral-200 p-6 sm:p-8 bg-white">
        <Tabs defaultValue="login">
          <TabsList className="mb-6">
            <TabsTrigger value="login">Connexion</TabsTrigger>
            <TabsTrigger value="register">Créer un compte</TabsTrigger>
          </TabsList>

          <TabsContent value="login">
            {forgotMode ? (
              <div className="space-y-4">
                <h2 className="text-base font-bold">Mot de passe oublié</h2>
                {forgotSent ? (
                  <p className="text-sm text-[#1F4FD8]">
                    Si un compte est associé à {loginEmail}, un lien de réinitialisation a été
                    envoyé.
                  </p>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setForgotSent(true);
                    }}
                    className="space-y-3"
                  >
                    <Input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="Votre adresse email"
                    />
                    <Button type="submit" className="w-full">
                      Envoyer le lien
                    </Button>
                  </form>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(false);
                    setForgotSent(false);
                  }}
                  className="text-xs font-semibold underline text-neutral-600 cursor-pointer"
                >
                  Retour à la connexion
                </button>
              </div>
            ) : (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                    Email
                  </label>
                  <Input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="vous@exemple.com"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                    Mot de passe
                  </label>
                  <Input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                </div>

                <div className="flex items-center justify-between text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="accent-[#0A0A0A]"
                    />
                    <span>Se souvenir de moi</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setForgotMode(true)}
                    className="underline text-neutral-600 hover:text-[#0A0A0A] cursor-pointer"
                  >
                    Mot de passe oublié ?
                  </button>
                </div>

                <TurnstileWidget onToken={setLoginTurnstile} compact />

                <Button type="submit" disabled={loading} size="lg" className="w-full">
                  {loading ? 'Connexion...' : 'Se connecter'}
                </Button>

                <div className="relative py-3 text-center text-xs text-neutral-400">
                  <span className="bg-white px-3 relative z-10 uppercase">ou</span>
                  <div className="absolute inset-x-0 top-1/2 border-t border-neutral-200" />
                </div>

                <Button
                  type="button"
                  variant="outline"
                  onClick={handleGoogleOAuth}
                  className="w-full"
                >
                  Continuer avec Google
                </Button>
              </form>
            )}
          </TabsContent>

          <TabsContent value="register">
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                  Nom complet *
                </label>
                <Input
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Prénom & Nom"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                  Email *
                </label>
                <Input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="vous@exemple.com"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                  Mot de passe (6+ caractères) *
                </label>
                <Input
                  type="password"
                  required
                  minLength={6}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                  Mon signe astrologique (optionnel)
                </label>
                <select
                  value={regSign}
                  onChange={(e) => setRegSign(e.target.value)}
                  className="w-full h-11 px-3 border border-neutral-300 bg-white text-sm focus:outline-none focus:border-[#0A0A0A]"
                >
                  <option value="">Sélectionner mon signe</option>
                  {ZODIAC_SIGNS.map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {s.number} · {s.nameFr}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-neutral-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 accent-[#0A0A0A]"
                />
                <span>
                  J’accepte les{' '}
                  <Link href="/cgv" className="underline text-[#0A0A0A]">
                    conditions générales de vente
                  </Link>{' '}
                  et la{' '}
                  <Link href="/confidentialite" className="underline text-[#0A0A0A]">
                    politique de confidentialité
                  </Link>
                  .
                </span>
              </label>

              <TurnstileWidget onToken={setRegTurnstile} compact />

              <Button type="submit" disabled={loading} size="lg" className="w-full">
                {loading ? 'Création...' : 'Créer mon compte'}
              </Button>

              <div className="relative py-3 text-center text-xs text-neutral-400">
                <span className="bg-white px-3 relative z-10 uppercase">ou</span>
                <div className="absolute inset-x-0 top-1/2 border-t border-neutral-200" />
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={handleGoogleOAuth}
                className="w-full"
              >
                S’inscrire avec Google
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
