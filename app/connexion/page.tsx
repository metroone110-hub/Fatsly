'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, KeyRound, LogOut, Mail, ShieldCheck, Sparkles, User } from 'lucide-react';
import { useStore } from '@/lib/store-context';
import {
  firebaseLogOut,
  formatFirebaseAuthError,
  getFirebaseErrorCode,
  sendFirebasePasswordReset,
  signInWithFirebaseEmail,
  signInWithGoogle,
  signUpWithFirebaseEmail,
  syncFirebaseUserProfile,
} from '@/lib/firebase';
import { UserProfile } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ZODIAC_SIGNS, getSignBySlug } from '@/lib/zodiac-data';
import { TurnstileWidget } from '@/components/TurnstileWidget';
import { toast } from 'sonner';

export default function ConnexionPage() {
  const router = useRouter();
  const { user, authProvider, authReady, setUser } = useStore();

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  // Forgot password via Brevo OTP + Firebase reset
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotOtpSent, setForgotOtpSent] = useState(false);
  const [forgotChallenge, setForgotChallenge] = useState('');
  const [forgotOtpCode, setForgotOtpCode] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');

  // Register state + Brevo OTP 2-step + Firebase Auth sync
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regSign, setRegSign] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [regOtpSent, setRegOtpSent] = useState(false);
  const [regChallenge, setRegChallenge] = useState('');
  const [regOtpCode, setRegOtpCode] = useState('');

  const [loginTurnstile, setLoginTurnstile] = useState('');
  const [regTurnstile, setRegTurnstile] = useState('');
  const [loginTurnstileReset, setLoginTurnstileReset] = useState(0);
  const [regTurnstileReset, setRegTurnstileReset] = useState(0);
  const [showResendTurnstile, setShowResendTurnstile] = useState(false);
  const [resendTurnstile, setResendTurnstile] = useState('');
  const [resendTurnstileReset, setResendTurnstileReset] = useState(0);
  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    try {
      if (authProvider === 'firebase') {
        await firebaseLogOut();
      }
      await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      });
    } catch {
      // Ignore network hiccup
    }
    setUser(null, null);
    toast.success('Session fermée.');
  };

  if (!authReady) {
    return (
      <div className="max-w-[540px] mx-auto px-5 py-20 lg:py-28">
        <div className="border border-neutral-200 p-8 bg-white space-y-4 animate-pulse">
          <div className="h-3 w-36 bg-neutral-200" />
          <div className="h-8 w-52 bg-neutral-200" />
          <div className="h-11 w-full bg-neutral-100" />
          <div className="h-11 w-full bg-neutral-100" />
        </div>
      </div>
    );
  }

  // If already logged in, display complete Profile card instead of login bar
  if (user) {
    const sign = getSignBySlug(user.zodiacSign);
    return (
      <div className="max-w-[640px] mx-auto px-5 py-14 lg:py-24 space-y-6">
        <div className="space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#10B981] flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Session active</span>
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight">
            Mon Profil FATSLY
          </h1>
        </div>

        <div className="border border-neutral-200 bg-white p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-4 pb-5 border-b border-neutral-100">
            <div className="h-14 w-14 rounded-full bg-[#0A0A0A] text-white font-display text-lg font-extrabold flex items-center justify-center shrink-0">
              {user.fullName
                .split(' ')
                .map((p) => p[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl font-extrabold uppercase truncate">
                {user.fullName}
              </h2>
              <p className="text-sm text-neutral-600 truncate">{user.email}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-3.5 bg-[#F7F7F7] border border-neutral-200">
              <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                Téléphone
              </p>
              <p className="font-semibold mt-1">{user.phone || 'Non renseigné'}</p>
            </div>
            <div className="p-3.5 bg-[#F7F7F7] border border-neutral-200">
              <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                Signe Zodiaque
              </p>
              <p className="font-semibold mt-1 flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#E10600]" />
                <span>{sign ? `${sign.number} · ${sign.nameFr}` : 'Non défini'}</span>
              </p>
            </div>
            <div className="p-3.5 bg-[#F7F7F7] border border-neutral-200">
              <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                Statut du compte
              </p>
              <p className="font-semibold mt-1 text-[#10B981]">
                {user.emailVerified
                  ? authProvider === 'firebase'
                    ? 'Vérifié (Firebase / Google)'
                    : 'Vérifié via OTP Brevo'
                  : 'Actif'}
              </p>
            </div>
            <div className="p-3.5 bg-[#F7F7F7] border border-neutral-200">
              <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                Adresses enregistrées
              </p>
              <p className="font-semibold mt-1">{user.addresses.length}</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Button asChild size="lg" className="flex-1">
              <Link href="/compte">
                <User className="h-4 w-4" />
                <span>Ouvrir mon espace complet</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button type="button" variant="outline" size="lg" onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
              <span>Se déconnecter</span>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const establishFirebaseBackendSession = async (
    fbUser: import('firebase/auth').User,
    overrides?: { fullName?: string; phone?: string; zodiacSign?: string; remember?: boolean }
  ): Promise<UserProfile> => {
    let profile: UserProfile = {
      id: fbUser.uid,
      email: fbUser.email || '',
      fullName: overrides?.fullName || fbUser.displayName || 'Client FATSLY',
      phone: overrides?.phone || '',
      zodiacSign: overrides?.zodiacSign,
      role: 'customer',
      emailVerified: fbUser.emailVerified,
      notifyDrops: true,
      notifyOrders: true,
      addresses: [],
      createdAt: fbUser.metadata.creationTime || new Date().toISOString(),
    };

    try {
      profile = await syncFirebaseUserProfile(fbUser);
    } catch {
      // Keep fallback if Firestore rules block or client is offline
    }

    try {
      const idToken = await fbUser.getIdToken();
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'firebase_session',
          idToken,
          fullName: overrides?.fullName || profile.fullName,
          phone: overrides?.phone || profile.phone,
          zodiacSign: overrides?.zodiacSign || profile.zodiacSign,
          rememberMe: overrides?.remember ?? true,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { user?: UserProfile };
        if (data.user) {
          profile = {
            ...data.user,
            fullName:
              data.user.fullName && data.user.fullName !== 'Client FATSLY'
                ? data.user.fullName
                : profile.fullName,
            phone: data.user.phone || profile.phone,
            zodiacSign: data.user.zodiacSign || profile.zodiacSign,
            emailVerified: Boolean(data.user.emailVerified || profile.emailVerified),
            addresses:
              profile.addresses.length > 0 ? profile.addresses : data.user.addresses || [],
          };
        }
      }
    } catch {
      // Non-fatal if server session endpoint is unreachable
    }

    return profile;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      // 1. Try Firebase Email/Password authentication first
      try {
        const credential = await signInWithFirebaseEmail(loginEmail, loginPassword);
        const profile = await establishFirebaseBackendSession(credential.user, {
          remember: rememberMe,
        });
        setUser(profile, 'firebase');
        toast.success('Bon retour chez FATSLY.');
        router.push('/compte');
        return;
      } catch (fbErr) {
        const code = getFirebaseErrorCode(fbErr);
        // Fall back to server OTP/password store for legacy or disabled Email/Password Firebase setups
        if (
          code !== 'auth/user-not-found' &&
          code !== 'auth/invalid-credential' &&
          code !== 'auth/wrong-password' &&
          code !== 'auth/operation-not-allowed' &&
          code !== 'auth/unauthorized-domain'
        ) {
          toast.error(formatFirebaseAuthError(fbErr).message);
          return;
        }
      }

      // 2. Fallback to FATSLY backend authentication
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
        setLoginTurnstileReset((n) => n + 1);
        toast.error(data.error || 'Email ou mot de passe incorrect.');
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

  const handleRequestForgotOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const [otpRes] = await Promise.all([
        fetch('/api/otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: loginEmail,
            purpose: 'reset_password',
            turnstileToken: loginTurnstile || undefined,
          }),
        }),
        sendFirebasePasswordReset(loginEmail).catch(() => {}),
      ]);
      const data = await otpRes.json();
      if (!otpRes.ok) {
        setLoginTurnstileReset((n) => n + 1);
        toast.error(data.error || 'Envoi OTP impossible.');
        return;
      }
      setLoginTurnstile('');
      setForgotChallenge(data.challengeToken);
      setForgotOtpSent(true);
      toast.success(`Code OTP envoyé par e-mail via Brevo à ${loginEmail}.`);
    } catch {
      toast.error('Erreur réseau.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmForgotOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reset_password',
          email: loginEmail,
          otpChallengeToken: forgotChallenge,
          otpCode: forgotOtpCode,
          newPassword: forgotNewPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Réinitialisation impossible.');
        return;
      }
      setUser(data.user, 'local');
      toast.success('Mot de passe réinitialisé avec succès.');
      router.push('/compte');
    } catch {
      toast.error('Erreur réseau.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestRegisterOtp = async (e: React.FormEvent, isResend = false) => {
    e.preventDefault();
    if (!regName.trim() || !regEmail.trim() || regPassword.length < 6 || !acceptedTerms) {
      toast.error('Complétez tous les champs requis et acceptez les conditions.');
      return;
    }
    const tokenToSend = isResend ? resendTurnstile : regTurnstile;
    setLoading(true);
    try {
      const res = await fetch('/api/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: regEmail,
          name: regName,
          purpose: 'register',
          turnstileToken: tokenToSend || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (isResend) {
          setShowResendTurnstile(true);
          setResendTurnstileReset((n) => n + 1);
        } else {
          setRegTurnstileReset((n) => n + 1);
        }
        toast.error(data.error || 'Envoi du code OTP impossible.');
        return;
      }
      setRegTurnstile('');
      setResendTurnstile('');
      setShowResendTurnstile(false);
      setRegChallenge(data.challengeToken);
      setRegOtpSent(true);
      toast.success(`Code OTP à 6 chiffres envoyé à ${regEmail} via Brevo.`);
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
          phone: regPhone,
          password: regPassword,
          zodiacSign: regSign || undefined,
          acceptedTerms,
          otpChallengeToken: regChallenge,
          otpCode: regOtpCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Inscription impossible.');
        return;
      }

      // Sync the verified customer with Firebase Auth as well
      let finalUser: UserProfile = data.user;
      let provider: 'firebase' | 'local' = 'local';
      try {
        const fbCred = await signUpWithFirebaseEmail({
          email: regEmail,
          password: regPassword,
          fullName: regName,
        });
        finalUser = await establishFirebaseBackendSession(fbCred.user, {
          fullName: regName,
          phone: regPhone,
          zodiacSign: regSign || undefined,
        });
        provider = 'firebase';
      } catch {
        // Keep verified Brevo OTP session if Firebase Email/Password provider is not enabled yet
      }

      setUser(finalUser, provider);
      toast.success('Compte vérifié et créé ! Bienvenue chez FATSLY.');
      router.push('/compte');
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
      if (!credential) {
        toast.info('Redirection sécurisée vers Google...');
        return;
      }
      const profile = await establishFirebaseBackendSession(credential.user);
      setUser(profile, 'firebase');
      toast.success(`Bienvenue ${profile.fullName}`);
      router.push('/compte');
    } catch (err) {
      const formatted = formatFirebaseAuthError(err);
      if (formatted.cancelled) {
        toast.info(formatted.message);
      } else {
        toast.error(formatted.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[540px] mx-auto px-5 py-14 lg:py-24">
      <div className="mb-8 space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E10600]">
          Espace membre · Vérification OTP Brevo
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
                <h2 className="text-base font-bold flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-[#E10600]" />
                  <span>Réinitialisation par code OTP Brevo</span>
                </h2>
                {forgotOtpSent ? (
                  <form onSubmit={handleConfirmForgotOtp} className="space-y-3">
                    <p className="text-xs text-[#1F4FD8] font-medium">
                      Saisissez le code à 6 chiffres envoyé à <strong>{loginEmail}</strong>.
                    </p>
                    <Input
                      required
                      maxLength={6}
                      value={forgotOtpCode}
                      onChange={(e) => setForgotOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Code OTP à 6 chiffres"
                      className="font-mono text-center tracking-[0.35em] text-base"
                    />
                    <Input
                      type="password"
                      required
                      minLength={6}
                      value={forgotNewPassword}
                      onChange={(e) => setForgotNewPassword(e.target.value)}
                      placeholder="Nouveau mot de passe (6+ caractères)"
                    />
                    <Button type="submit" disabled={loading} className="w-full">
                      {loading ? 'Vérification...' : 'Valider & Me connecter'}
                    </Button>
                  </form>
                ) : (
                  <form onSubmit={handleRequestForgotOtp} className="space-y-3">
                    <Input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="Votre adresse email"
                    />
                    <Button type="submit" disabled={loading} className="w-full">
                      {loading ? 'Envoi OTP...' : 'Envoyer un code OTP par e-mail'}
                    </Button>
                  </form>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(false);
                    setForgotOtpSent(false);
                    setForgotOtpCode('');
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

                <TurnstileWidget
                  onToken={setLoginTurnstile}
                  resetSignal={loginTurnstileReset}
                  compact
                />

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
                  disabled={loading}
                  onClick={handleGoogleOAuth}
                  className="w-full"
                >
                  Continuer avec Google
                </Button>
              </form>
            )}
          </TabsContent>

          <TabsContent value="register">
            {regOtpSent ? (
              <form onSubmit={handleRegister} className="space-y-4">
                <div className="p-4 bg-[#F7F7F7] border border-neutral-200 space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 text-[#1F4FD8]">
                    <Mail className="h-3.5 w-3.5" />
                    <span>Vérification OTP Brevo</span>
                  </p>
                  <p className="text-xs text-neutral-600">
                    Un code à 6 chiffres vient d’être envoyé à <strong>{regEmail}</strong>. Saisissez-le pour activer votre profil FATSLY.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                    Code OTP (6 chiffres) *
                  </label>
                  <Input
                    required
                    maxLength={6}
                    value={regOtpCode}
                    onChange={(e) => setRegOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="font-mono text-center tracking-[0.35em] text-lg h-12"
                  />
                </div>

                <Button type="submit" disabled={loading || regOtpCode.length < 6} size="lg" className="w-full">
                  {loading ? 'Création...' : 'Vérifier le code & Créer mon compte'}
                </Button>

                {showResendTurnstile && (
                  <div className="p-3 bg-[#F7F7F7] border border-neutral-200 space-y-2">
                    <p className="text-[11px] font-medium text-neutral-600">
                      Validez le contrôle anti-bot ci-dessous pour recevoir un nouveau code :
                    </p>
                    <TurnstileWidget
                      onToken={setResendTurnstile}
                      resetSignal={resendTurnstileReset}
                      compact
                    />
                  </div>
                )}

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={(e) =>
                      void handleRequestRegisterOtp(e as unknown as React.FormEvent, true)
                    }
                    disabled={loading}
                    className="underline text-neutral-600 hover:text-[#0A0A0A] cursor-pointer"
                  >
                    Renvoyer le code OTP
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRegOtpSent(false);
                      setRegOtpCode('');
                      setShowResendTurnstile(false);
                      setResendTurnstile('');
                      setRegTurnstileReset((n) => n + 1);
                    }}
                    className="underline text-neutral-500 hover:text-[#0A0A0A] cursor-pointer"
                  >
                    Modifier mes informations
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleRequestRegisterOtp} className="space-y-4">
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
                    Téléphone / WhatsApp
                  </label>
                  <Input
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="+225 07 00 00 00 00"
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

                <TurnstileWidget
                  onToken={setRegTurnstile}
                  resetSignal={regTurnstileReset}
                  compact
                />

                <Button type="submit" disabled={loading} size="lg" className="w-full">
                  {loading ? 'Envoi du code OTP...' : 'Recevoir le code OTP par e-mail'}
                </Button>

                <div className="relative py-3 text-center text-xs text-neutral-400">
                  <span className="bg-white px-3 relative z-10 uppercase">ou</span>
                  <div className="absolute inset-x-0 top-1/2 border-t border-neutral-200" />
                </div>

                <Button
                  type="button"
                  variant="outline"
                  disabled={loading}
                  onClick={handleGoogleOAuth}
                  className="w-full"
                >
                  S’inscrire avec Google
                </Button>
              </form>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
