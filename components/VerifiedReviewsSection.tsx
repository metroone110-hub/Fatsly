'use client';

import React, { useState } from 'react';
import { BadgeCheck, Camera, MessageSquarePlus, Star, X } from 'lucide-react';
import { Product } from '@/lib/types';
import { useStore } from '@/lib/store-context';
import { TurnstileWidget } from './TurnstileWidget';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

function resizeImageToDataUrl(file: File, maxDim = 640): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => reject(new Error('Invalid image'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('File read error'));
    reader.readAsDataURL(file);
  });
}

export function VerifiedReviewsSection({ product }: { product: Product }) {
  const { locale, user, refreshProducts } = useStore();
  const [formOpen, setFormOpen] = useState(false);
  const [authorState, setAuthor] = useState<string | null>(null);
  const [emailState, setEmail] = useState<string | null>(null);
  const [trackingCode, setTrackingCode] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);

  const author = authorState ?? (user?.fullName || '');
  const email = emailState ?? (user?.email || '');

  const reviews = product.reviews || [];
  const averageRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + (Number(r.rating) || 5), 0) / reviews.length).toFixed(1)
      : null;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Veuillez choisir un fichier image (JPG, PNG, WebP).');
      return;
    }
    try {
      const compressed = await resizeImageToDataUrl(file);
      if (compressed.length > 500000) {
        toast.error('Image trop volumineuse après compression.');
        return;
      }
      setPhotoDataUrl(compressed);
    } catch {
      toast.error('Impossible de lire cette image.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          author,
          email: email || user?.email || undefined,
          trackingCode: trackingCode || undefined,
          rating,
          comment,
          photoUrl: photoDataUrl || undefined,
          turnstileToken: turnstileToken || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Impossible de publier votre avis.');
        return;
      }
      toast.success('Merci ! Votre avis vérifié est maintenant publié.');
      setComment('');
      setPhotoDataUrl('');
      setTrackingCode('');
      setFormOpen(false);
      await refreshProducts();
    } catch {
      toast.error('Erreur réseau lors de la publication.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mt-20 pt-12 border-t border-neutral-200 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-baseline gap-4">
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight">
            {locale === 'fr' ? 'Avis clients vérifiés' : 'Verified Customer Reviews'} ({reviews.length})
          </h2>
          {averageRating && (
            <div className="flex items-center gap-1.5 text-sm font-bold tabular-nums">
              <Star className="h-4 w-4 fill-[#0A0A0A]" />
              <span>{averageRating} / 5</span>
            </div>
          )}
        </div>

        <Button
          type="button"
          variant={formOpen ? 'subtle' : 'outline'}
          onClick={() => setFormOpen((v) => !v)}
        >
          <MessageSquarePlus className="h-4 w-4" />
          <span>
            {formOpen
              ? locale === 'fr'
                ? 'Fermer le formulaire'
                : 'Close Form'
              : locale === 'fr'
                ? 'Laisser un avis vérifié'
                : 'Write a Verified Review'}
          </span>
        </Button>
      </div>

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="border border-neutral-300 bg-[#F7F7F7] p-6 space-y-4 max-w-2xl"
        >
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-[#1F4FD8] flex items-center gap-1.5">
              <BadgeCheck className="h-4 w-4" />
              <span>Vérification d’achat requise</span>
            </p>
            <p className="text-xs text-neutral-600">
              {user
                ? 'Votre compte connecté est utilisé pour vérifier votre commande, ou indiquez un code de suivi (ex: FAT-CI-1042).'
                : 'Entrez l’email et le code de suivi de votre commande FATSLY (ex: FAT-CI-1042) pour valider votre avis.'}
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600">
              Note *
            </label>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  type="button"
                  key={star}
                  onClick={() => setRating(star)}
                  aria-label={`${star} étoiles`}
                  className="p-1 cursor-pointer"
                >
                  <Star
                    className={cn(
                      'h-5 w-5 transition-colors',
                      star <= rating
                        ? 'fill-[#0A0A0A] text-[#0A0A0A]'
                        : 'text-neutral-300'
                    )}
                  />
                </button>
              ))}
              <span className="text-xs font-bold ml-2 tabular-nums">{rating} / 5</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1">
                Nom affiché *
              </label>
              <Input
                required
                minLength={2}
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Ex: Kouassi A."
                className="bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1">
                Email de commande {!user && '*'}
              </label>
              <Input
                type="email"
                required={!user}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="client@exemple.com"
                className="bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1">
              Code de suivi {!user ? '*' : '(optionnel si acheté avec ce compte)'}
            </label>
            <Input
              required={!user}
              value={trackingCode}
              onChange={(e) => setTrackingCode(e.target.value.toUpperCase())}
              placeholder="Ex: FAT-CI-1042"
              className="bg-white font-mono uppercase"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1">
              Votre avis (coupe, tissu, livraison) *
            </label>
            <textarea
              required
              minLength={10}
              maxLength={600}
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Partagez votre retour authentique sur cette pièce FATSLY..."
              className="w-full rounded-xs border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-[#0A0A0A] placeholder:text-neutral-400 focus-visible:outline-none focus-visible:border-[#0A0A0A]"
            />
          </div>

          <div className="space-y-2">
            <label className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider px-3 py-2 border border-neutral-300 bg-white hover:border-[#0A0A0A] cursor-pointer">
              <Camera className="h-3.5 w-3.5" />
              <span>Ajouter une photo portée (optionnel)</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </label>
            {photoDataUrl && (
              <div className="relative inline-block ml-3 align-middle">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoDataUrl}
                  alt="Aperçu photo client"
                  className="h-16 w-16 object-cover border border-neutral-300"
                />
                <button
                  type="button"
                  onClick={() => setPhotoDataUrl('')}
                  aria-label="Retirer la photo"
                  className="absolute -top-2 -right-2 h-5 w-5 bg-[#0A0A0A] text-white flex items-center justify-center rounded-full cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>

          <TurnstileWidget onToken={setTurnstileToken} compact />

          <Button type="submit" disabled={submitting}>
            {submitting ? 'Vérification...' : 'Publier mon avis vérifié'}
          </Button>
        </form>
      )}

      {reviews.length === 0 ? (
        <p className="text-sm text-neutral-500">
          Aucun avis publié pour cette pièce pour le moment. Soyez le premier client vérifié à partager votre retour.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {reviews.map((rev) => (
            <div key={rev.id} className="border border-neutral-200 p-6 space-y-3 bg-white">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold">{rev.author}</span>
                  {rev.verified && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#1F4FD8]">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      <span>Achat vérifié</span>
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-[#0A0A0A]" />
                  ))}
                </div>
              </div>

              <p className="text-sm text-neutral-700 leading-relaxed">{rev.comment}</p>

              {rev.photoUrl && (
                <div>
                  <button
                    type="button"
                    onClick={() => setPreviewPhoto(rev.photoUrl || null)}
                    className="block border border-neutral-200 hover:border-[#0A0A0A] overflow-hidden cursor-pointer"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={rev.photoUrl}
                      alt={`Photo client ${rev.author}`}
                      className="h-24 w-24 object-cover"
                    />
                  </button>
                </div>
              )}

              <p className="text-[11px] text-neutral-400">
                {rev.verified ? 'Achat vérifié' : 'Client'} · {rev.date}
              </p>
            </div>
          ))}
        </div>
      )}

      {previewPhoto && (
        <div
          onClick={() => setPreviewPhoto(null)}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="relative max-w-lg w-full bg-white p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewPhoto} alt="Photo client agrandie" className="w-full h-auto max-h-[80vh] object-contain" />
            <button
              type="button"
              onClick={() => setPreviewPhoto(null)}
              aria-label="Fermer"
              className="absolute top-4 right-4 h-9 w-9 bg-[#0A0A0A] text-white flex items-center justify-center cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
