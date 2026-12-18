'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StudioShowroomMap } from '@/components/StudioShowroomMap';
import { TurnstileWidget } from '@/components/TurnstileWidget';
import { useStore } from '@/lib/store-context';
import { toast } from 'sonner';

export default function ContactPage() {
  const { user } = useStore();
  const [nameState, setName] = useState<string | null>(null);
  const [emailState, setEmail] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const name = nameState ?? (user?.fullName || '');
  const email = emailState ?? (user?.email || '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          message,
          turnstileToken: turnstileToken || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Impossible d’envoyer le message.');
        return;
      }
      setSent(true);
      setMessage('');
      toast.success('Message envoyé au studio FATSLY.');
    } catch {
      toast.error('Erreur réseau lors de l’envoi.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-[1000px] mx-auto px-5 sm:px-8 py-12 lg:py-20">
      <div className="pb-6 border-b border-neutral-200 mb-10">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E10600]">
          Studio Abidjan
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-extrabold uppercase tracking-tight mt-1">
          Contact
        </h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
        <div className="md:col-span-5 space-y-5 text-sm text-neutral-700">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-neutral-400">
              Service Client
            </p>
            <p className="font-semibold text-[#0A0A0A] mt-1">commandes@fatsly.ci</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-neutral-400">
              WhatsApp Studio
            </p>
            <p className="font-semibold text-[#0A0A0A] mt-1">+225 07 00 00 00 00</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-neutral-400">
              Adresse
            </p>
            <p className="mt-1">Cocody Riviera, Abidjan, Côte d’Ivoire</p>
          </div>
        </div>

        <div className="md:col-span-7">
          {sent ? (
            <div className="border border-neutral-200 p-8 bg-[#F7F7F7] space-y-4">
              <div className="space-y-1">
                <p className="font-bold text-base">Message transmis au studio.</p>
                <p className="text-sm text-neutral-600">
                  Notre équipe vous répond sous 24 heures ouvrées.
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => setSent(false)}>
                Envoyer un autre message
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Votre nom"
              />
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Votre email"
              />
              <textarea
                required
                minLength={8}
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Votre message (commande, taille, presse, partenariat)..."
                className="w-full rounded-xs border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-[#0A0A0A] placeholder:text-neutral-400 focus-visible:outline-none focus-visible:border-[#0A0A0A]"
              />
              <TurnstileWidget onToken={setTurnstileToken} compact />
              <Button type="submit" disabled={sending} size="lg">
                {sending ? 'Envoi en cours...' : 'Envoyer le message'}
              </Button>
            </form>
          )}
        </div>
      </div>

      <section className="mt-14 pt-10 border-t border-neutral-200 space-y-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E10600]">
            Localisation Abidjan
          </p>
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight mt-1">
            Showroom FATSLY · Cocody Riviera
          </h2>
        </div>
        <StudioShowroomMap />
      </section>
    </div>
  );
}
