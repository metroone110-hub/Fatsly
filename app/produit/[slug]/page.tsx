'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { notFound, useParams } from 'next/navigation';
import {
  Bell,
  Box,
  Check,
  Heart,
  Image as ImageIcon,
  Ruler,
  Share2,
  ShoppingBag,
  Star,
  Truck,
  ZoomIn,
} from 'lucide-react';
import { useStore } from '@/lib/store-context';
import { formatPrice, getT } from '@/lib/i18n';
import { ProductVisual } from '@/components/ProductVisual';
import { ProductCard } from '@/components/ProductCard';
import { RestockModal } from '@/components/RestockModal';

const Hoodie3DViewer = dynamic(
  () => import('@/components/Hoodie3DViewer').then((mod) => mod.Hoodie3DViewer),
  { ssr: false }
);
import { Button } from '@/components/ui/button';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

export default function ProductDetailPage() {
  const params = useParams<{ slug: string }>();
  const { locale, currency, products, favorites, toggleFavorite, addToCart } = useStore();
  const t = getT(locale);

  const product = products.find((p) => p.slug === params.slug);
  if (!product) {
    notFound();
  }

  const sizes = Object.keys(product.sizeStock);
  const [selectedSize, setSelectedSize] = useState<string>(sizes[0] || 'L');
  const [selectedColorIdx, setSelectedColorIdx] = useState<number>(0);
  const [viewMode, setViewMode] = useState<'photo' | '3d'>('photo');
  const [zoomed, setZoomed] = useState(false);
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  const isFav = favorites.includes(product.id);
  const selectedColor = product.colors[selectedColorIdx] || product.colors[0];
  const stockForSize = product.sizeStock[selectedSize] ?? 0;
  const canPurchase = product.available && stockForSize > 0;

  const related = products
    .filter((p) => p.id !== product.id && (p.category === product.category || p.available))
    .slice(0, 3);

  const handleAdd = () => {
    if (!canPurchase) return;
    addToCart({
      productId: product.id,
      slug: product.slug,
      nameFr: product.nameFr,
      nameEn: product.nameEn,
      priceFcfa: product.priceFcfa,
      size: selectedSize,
      color: selectedColor?.nameFr || 'Noir',
      quantity: 1,
      image: product.images[0],
      category: product.category,
      signNumber: product.signNumber,
      accentColor: product.accentColor,
    });
    toast.success('Ajouté au panier');
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Lien copié dans le presse-papiers');
    } catch {
      toast.error('Impossible de copier le lien');
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `${product.nameFr} — FATSLY Collection Zodiaque`
  )}`;

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-10 lg:py-16">
      {/* Structured Data SEO (JSON-LD) */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: product.nameFr,
            description: product.descriptionFr,
            brand: { '@type': 'Brand', name: 'FATSLY' },
            offers: {
              '@type': 'Offer',
              priceCurrency: 'XOF',
              price: product.priceFcfa,
              availability: product.available
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
            },
          }),
        }}
      />

      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-8">
        <Link href="/collection" className="hover:text-[#0A0A0A]">
          Collection
        </Link>
        <span>/</span>
        <span className="text-[#0A0A0A]">
          {locale === 'fr' ? product.nameFr : product.nameEn}
        </span>
      </div>

      {/* Main PDP Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Left Sticky Gallery */}
        <div className="lg:col-span-7 space-y-4">
          {product.modelUrl && (
            <div className="flex items-center justify-between gap-3 border border-neutral-200 bg-white px-4 py-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-600">
                {locale === 'fr' ? 'Mode d’inspection' : 'Inspection Mode'}
              </span>
              <div className="inline-flex bg-[#F7F7F7] border border-neutral-200 p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('photo')}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer',
                    viewMode === 'photo'
                      ? 'bg-[#0A0A0A] text-white'
                      : 'text-neutral-600 hover:text-[#0A0A0A]'
                  )}
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoomed(false);
                    setViewMode('3d');
                  }}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer',
                    viewMode === '3d'
                      ? 'bg-[#0A0A0A] text-white'
                      : 'text-neutral-600 hover:text-[#0A0A0A]'
                  )}
                >
                  <Box className="h-3.5 w-3.5" />
                  <span>Vue 3D · 360°</span>
                </button>
              </div>
            </div>
          )}

          {viewMode === '3d' && product.modelUrl ? (
            <div className="relative aspect-[4/5] w-full bg-[#F7F7F7] border border-neutral-200 overflow-hidden">
              <Hoodie3DViewer
                key={product.modelUrl}
                modelUrl={product.modelUrl}
                alt={locale === 'fr' ? product.nameFr : product.nameEn}
                locale={locale}
              />
            </div>
          ) : (
            <div
              onClick={() => setZoomed((z) => !z)}
              className="relative aspect-[4/5] w-full bg-[#F7F7F7] overflow-hidden cursor-zoom-in"
            >
              <div
                className={cn(
                  'w-full h-full transition-transform duration-500 ease-out',
                  zoomed ? 'scale-125' : 'scale-100'
                )}
              >
                <ProductVisual
                  product={product}
                  colorHex={selectedColor?.hex}
                  imageIndex={selectedColorIdx}
                  priority
                  zoomOnHover={false}
                />
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setZoomed((z) => !z);
                }}
                aria-label="Zoomer sur l’image"
                className="absolute bottom-4 right-4 h-10 w-10 bg-white border border-neutral-200 flex items-center justify-center text-[#0A0A0A]"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            </div>
          )}

          {(product.images.length > 1 || product.modelUrl) && (
            <div className="grid grid-cols-7 gap-2.5">
              {product.modelUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setZoomed(false);
                    setViewMode('3d');
                  }}
                  aria-label="Vue 3D interactive 360°"
                  className={cn(
                    'relative aspect-square bg-[#0A0A0A] text-white border flex flex-col items-center justify-center gap-1 p-1.5 cursor-pointer',
                    viewMode === '3d'
                      ? 'border-[#E10600] ring-1 ring-[#E10600]'
                      : 'border-neutral-300 hover:border-[#0A0A0A]'
                  )}
                >
                  <Box className="h-4 w-4" />
                  <span className="text-[9px] font-bold uppercase tracking-wider">3D 360°</span>
                </button>
              )}
              {product.images.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => {
                    setSelectedColorIdx(idx);
                    setViewMode('photo');
                  }}
                  aria-label={product.colors[idx]?.nameFr || `Vue ${idx + 1}`}
                  className={cn(
                    'relative aspect-square bg-[#F7F7F7] border overflow-hidden p-1.5 cursor-pointer',
                    viewMode === 'photo' && selectedColorIdx === idx
                      ? 'border-[#0A0A0A] ring-1 ring-[#0A0A0A]'
                      : 'border-neutral-200 hover:border-neutral-400'
                  )}
                >
                  <ProductVisual
                    product={{ ...product, images: [imgUrl] }}
                    zoomOnHover={false}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Sticky Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-6">
          <div className="space-y-2 pb-5 border-b border-neutral-200">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-widest text-neutral-500">
                {product.signNumber ? `Signe ${product.signNumber} · ` : ''}
                {product.category.replace('-', ' ')}
              </p>
              <span
                className={cn(
                  'text-[11px] font-bold uppercase tracking-widest px-2.5 py-1',
                  product.available
                    ? 'bg-[#1F4FD8] text-white'
                    : 'bg-[#0A0A0A] text-white'
                )}
              >
                {product.available ? t.product.available : t.product.unavailable}
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight">
              {locale === 'fr' ? product.nameFr : product.nameEn}
            </h1>

            <p className="text-2xl font-bold tabular-nums pt-1">
              {formatPrice(product.priceFcfa, currency)}
            </p>
          </div>

          {/* Color Selector */}
          <div className="space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-600">
              {t.product.selectColor} :{' '}
              <span className="text-[#0A0A0A]">
                {locale === 'fr' ? selectedColor?.nameFr : selectedColor?.nameEn}
              </span>
            </p>
            <div className="flex items-center gap-2.5">
              {product.colors.map((c, idx) => (
                <button
                  key={c.nameFr}
                  onClick={() => {
                    setSelectedColorIdx(idx);
                    setViewMode('photo');
                  }}
                  aria-label={c.nameFr}
                  className={cn(
                    'h-9 w-9 rounded-xs border-2 transition-transform cursor-pointer',
                    selectedColorIdx === idx
                      ? 'border-[#E10600] scale-105'
                      : 'border-neutral-300'
                  )}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>

          {/* Size Selector */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                {t.product.selectSize}
              </span>
              <button
                onClick={() => setSizeGuideOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold underline text-neutral-600 hover:text-[#0A0A0A] cursor-pointer"
              >
                <Ruler className="h-3.5 w-3.5" />
                <span>{t.product.sizeGuide}</span>
              </button>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {sizes.map((sz) => {
                const qty = product.sizeStock[sz] ?? 0;
                const isSelected = selectedSize === sz;
                return (
                  <button
                    key={sz}
                    onClick={() => setSelectedSize(sz)}
                    className={cn(
                      'h-11 border text-xs font-bold uppercase transition-colors cursor-pointer relative',
                      isSelected
                        ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                        : 'bg-white text-[#0A0A0A] border-neutral-300 hover:border-[#0A0A0A]',
                      !product.available && 'opacity-70'
                    )}
                  >
                    <span>{sz}</span>
                    {product.available && qty === 0 && (
                      <span className="block text-[9px] font-normal text-neutral-400">
                        Épuisé
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Actions */}
          <div className="space-y-3 pt-2">
            <div className="flex gap-2.5">
              <Button
                size="lg"
                disabled={!canPurchase}
                onClick={handleAdd}
                className="flex-1"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>{t.product.addToCart}</span>
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={() => toggleFavorite(product.id)}
                aria-label="Favoris"
                className="px-4"
              >
                <Heart className={cn('h-4 w-4', isFav && 'fill-[#E10600] text-[#E10600]')} />
              </Button>
            </div>

            {!canPurchase && (
              <Button
                variant="accent"
                size="lg"
                onClick={() => setNotifyOpen(true)}
                className="w-full"
              >
                <Bell className="h-4 w-4" />
                <span>{t.product.notifyMe}</span>
              </Button>
            )}
          </div>

          {/* Delivery & Share */}
          <div className="p-4 bg-[#F7F7F7] border border-neutral-200 space-y-2.5 text-xs text-neutral-700">
            <div className="flex items-center gap-2.5 font-medium">
              <Truck className="h-4 w-4 shrink-0" />
              <span>{t.product.deliveryEstimate}</span>
            </div>
            <div className="flex items-center gap-4 pt-2 border-t border-neutral-200">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold hover:text-[#0A0A0A]"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>{t.product.shareWhatsapp}</span>
              </a>
              <button
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 font-semibold hover:text-[#0A0A0A] cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                <span>{t.product.copyLink}</span>
              </button>
            </div>
          </div>

          {/* Details Accordion */}
          <Accordion type="single" collapsible defaultValue="desc" className="border-t border-neutral-200">
            <AccordionItem value="desc">
              <AccordionTrigger>{t.product.description}</AccordionTrigger>
              <AccordionContent>
                {locale === 'fr' ? product.descriptionFr : product.descriptionEn}
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="care">
              <AccordionTrigger>{t.product.fabricCare}</AccordionTrigger>
              <AccordionContent>
                {locale === 'fr' ? product.fabricCareFr : product.fabricCareEn}
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="shipping">
              <AccordionTrigger>Livraison & Paiement Côte d’Ivoire</AccordionTrigger>
              <AccordionContent>
                Livraison express en 24–48h à Abidjan (2 000 FCFA, offerte dès 50 000 FCFA) et
                expédition dans toute la Côte d’Ivoire (Yamoussoukro, Bouaké, San-Pédro). Paiement
                via Wave, Orange Money, MTN, Moov, carte bancaire ou à la livraison.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </div>

      {/* Reviews */}
      <section className="mt-20 pt-12 border-t border-neutral-200">
        <div className="flex items-baseline justify-between mb-8">
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight">
            {t.product.reviews} ({product.reviews.length})
          </h2>
          {product.reviews.length > 0 && (
            <div className="flex items-center gap-1.5 text-sm font-bold">
              <Star className="h-4 w-4 fill-[#0A0A0A]" />
              <span>5.0 / 5</span>
            </div>
          )}
        </div>

        {product.reviews.length === 0 ? (
          <p className="text-sm text-neutral-500">
            Aucun avis publié pour cette pièce pour le moment.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {product.reviews.map((rev) => (
              <div key={rev.id} className="border border-neutral-200 p-6 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold">{rev.author}</span>
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: rev.rating }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-[#0A0A0A]" />
                    ))}
                  </div>
                </div>
                <p className="text-sm text-neutral-700 leading-relaxed">{rev.comment}</p>
                <p className="text-[11px] text-neutral-400">
                  Achat vérifié · {rev.date}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Related Products */}
      <section className="mt-20 pt-12 border-t border-neutral-200">
        <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight mb-8">
          {t.product.related}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {related.map((item) => (
            <ProductCard key={item.id} product={item} />
          ))}
        </div>
      </section>

      <RestockModal
        product={product}
        selectedSize={selectedSize}
        open={notifyOpen}
        onOpenChange={setNotifyOpen}
      />

      <Dialog open={sizeGuideOpen} onOpenChange={setSizeGuideOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="font-display uppercase">Guide des tailles — Coupe Oversize</DialogTitle>
          </DialogHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse tabular-nums">
              <thead>
                <tr className="border-b border-neutral-200 font-bold uppercase text-neutral-500">
                  <th className="py-2.5 pr-4">Taille</th>
                  <th className="py-2.5 pr-4">Poitrine (cm)</th>
                  <th className="py-2.5 pr-4">Longueur (cm)</th>
                  <th className="py-2.5">Épaules (cm)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                <tr><td className="py-2.5 font-bold">S</td><td>56</td><td>70</td><td>52</td></tr>
                <tr><td className="py-2.5 font-bold">M</td><td>59</td><td>73</td><td>55</td></tr>
                <tr><td className="py-2.5 font-bold">L</td><td>62</td><td>76</td><td>58</td></tr>
                <tr><td className="py-2.5 font-bold">XL</td><td>65</td><td>79</td><td>61</td></tr>
                <tr><td className="py-2.5 font-bold">XXL</td><td>68</td><td>81</td><td>64</td></tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-neutral-500">
            Coupe ample streetwear. Prenez votre taille habituelle pour un rendu oversize
            authentique, ou une taille en dessous pour un porté plus ajusté.
          </p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
