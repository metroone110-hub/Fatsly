'use client';

import React, { useState } from 'react';
import { Bell, CheckCircle2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { Product } from '@/lib/types';
import { useStore } from '@/lib/store-context';
import { getT } from '@/lib/i18n';
import { TurnstileWidget } from './TurnstileWidget';

interface RestockModalProps {
  product: Product | null;
  selectedSize?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RestockModal({
  product,
  selectedSize = 'L',
  open,
  onOpenChange,
}: RestockModalProps) {
  const { locale, user } = useStore();
  const t = getT(locale);
  const [email, setEmail] = useState(user?.email || '');
  const [size, setSize] = useState(selectedSize);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/restock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          size,
          email,
          turnstileToken: turnstileToken || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Erreur lors de l’inscription');
      } else {
        setSubmitted(true);
      }
    } catch {
      setError('Erreur réseau. Veuillez réessayer.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(val) => {
        onOpenChange(val);
        if (!val) {
          setSubmitted(false);
          setError('');
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display uppercase tracking-tight">
            <Bell className="h-4 w-4 text-[#E10600]" />
            <span>{t.product.notifyMe}</span>
          </DialogTitle>
        </DialogHeader>

        {product && (
          <div className="space-y-4">
            <p className="text-sm text-neutral-600">
              {locale === 'fr' ? product.nameFr : product.nameEn} est en cours de production.
              Laissez votre email pour être alerté en priorité dès l’ouverture du drop.
            </p>

            {submitted ? (
              <div className="p-4 bg-[#F5F5F5] border border-neutral-200 flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-[#1F4FD8] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[#0A0A0A]">
                    {t.product.notifySuccess}
                  </p>
                  <p className="text-xs text-neutral-500 mt-1">
                    Taille sélectionnée : {size} · {email}
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                    Taille souhaitée
                  </label>
                  <div className="flex gap-1.5 flex-wrap">
                    {Object.keys(product.sizeStock).map((sz) => (
                      <button
                        type="button"
                        key={sz}
                        onClick={() => setSize(sz)}
                        className={`px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                          size === sz
                            ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                            : 'bg-white text-[#0A0A0A] border-neutral-300'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                    Adresse email
                  </label>
                  <Input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="vous@exemple.com"
                  />
                </div>

                <TurnstileWidget onToken={setTurnstileToken} compact />

                {error && <p className="text-xs font-medium text-[#E10600]">{error}</p>}

                <Button type="submit" disabled={loading} className="w-full">
                  {loading ? 'Enregistrement...' : 'Valider l’alerte'}
                </Button>
              </form>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
