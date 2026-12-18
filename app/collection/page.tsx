'use client';

import React, { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '@/lib/store-context';
import { ZODIAC_SIGNS } from '@/lib/zodiac-data';
import { ProductCard } from '@/components/ProductCard';
import { Button } from '@/components/ui/button';
import { ProductCategory } from '@/lib/types';

function CollectionContent() {
  const searchParams = useSearchParams();
  const { products, locale } = useStore();

  const initialCategory = (searchParams.get('category') as ProductCategory | 'all') || 'all';
  const initialGender = searchParams.get('gender') || 'all';
  const initialSign = searchParams.get('sign') || 'all';
  const initialNewOnly = searchParams.get('filter') === 'nouveautes';

  const [category, setCategory] = useState<string>(initialCategory);
  const [gender, setGender] = useState<string>(initialGender);
  const [signSlug, setSignSlug] = useState<string>(initialSign);
  const [sizeFilter, setSizeFilter] = useState<string>('all');
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(false);
  const [onlyNew, setOnlyNew] = useState<boolean>(initialNewOnly);
  const [maxPrice, setMaxPrice] = useState<number>(60000);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');
  const [visibleCount, setVisibleCount] = useState<number>(12);
  const [filtersOpen, setFiltersOpen] = useState<boolean>(false);

  const filtered = useMemo(() => {
    const list = products.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (gender !== 'all' && p.gender !== gender && p.gender !== 'unisexe') return false;
      if (signSlug !== 'all' && p.signSlug !== signSlug) return false;
      if (sizeFilter !== 'all' && !(sizeFilter in p.sizeStock)) return false;
      if (onlyAvailable && !p.available) return false;
      if (onlyNew && !p.isNew) return false;
      if (p.priceFcfa > maxPrice) return false;
      return true;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.priceFcfa - b.priceFcfa);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.priceFcfa - a.priceFcfa);
    }
    return list;
  }, [products, category, gender, signSlug, sizeFilter, onlyAvailable, onlyNew, maxPrice, sortBy]);

  const resetFilters = () => {
    setCategory('all');
    setGender('all');
    setSignSlug('all');
    setSizeFilter('all');
    setOnlyAvailable(false);
    setOnlyNew(false);
    setMaxPrice(60000);
    setSortBy('featured');
  };

  const categories = [
    { id: 'all', label: 'Tout' },
    { id: 't-shirts', label: 'T-Shirts' },
    { id: 'debardeurs', label: 'Débardeurs' },
    { id: 'manches-longues', label: 'Manches Longues' },
    { id: 'sweats', label: 'Sweats & Capuches' },
    { id: 'pantalons', label: 'Pantalons' },
    { id: 'casquettes', label: 'Casquettes' },
    { id: 'accessoires', label: 'Accessoires' },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-10 lg:py-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-neutral-200">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E10600]">
            Catalogue Officiel
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold uppercase tracking-tight mt-1">
            Collection Zodiaque
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setFiltersOpen((v) => !v)}
            className="lg:hidden inline-flex items-center gap-2 px-4 py-2.5 border border-neutral-300 text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Filtres</span>
          </button>

          <select
            aria-label="Trier les produits"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'featured' | 'price-asc' | 'price-desc')}
            className="h-10 px-3 border border-neutral-300 bg-white text-xs font-semibold uppercase tracking-wider focus:outline-none focus:border-[#0A0A0A]"
          >
            <option value="featured">Trier : Vedettes</option>
            <option value="price-asc">Prix : Croissant</option>
            <option value="price-desc">Prix : Décroissant</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-8">
        {/* Sidebar Filters */}
        <aside
          className={`lg:col-span-3 space-y-7 ${
            filtersOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between lg:hidden pb-3 border-b border-neutral-200">
            <span className="text-xs font-bold uppercase tracking-widest">Filtres</span>
            <button onClick={() => setFiltersOpen(false)} aria-label="Fermer">
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Catégorie */}
          <div className="space-y-2.5">
            <h2 className="text-[11px] font-bold uppercase tracking-widest text-neutral-500">
              Catégorie
            </h2>
            <div className="flex flex-col gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setCategory(cat.id)}
                  className={`text-left text-sm py-1 transition-colors cursor-pointer ${
                    category === cat.id
                      ? 'font-bold text-[#0A0A0A] underline underline-offset-4'
                      : 'text-neutral-600 hover:text-[#0A0A0A]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Signe */}
          <div className="space-y-2.5 pt-4 border-t border-neutral-200">
            <h2 className="text-[11px] font-bold uppercase tracking-widest text-neutral-500">
              Signe du zodiaque
            </h2>
            <select
              value={signSlug}
              onChange={(e) => setSignSlug(e.target.value)}
              className="w-full h-10 px-3 border border-neutral-300 bg-white text-sm focus:outline-none focus:border-[#0A0A0A]"
            >
              <option value="all">Tous les signes (01—12)</option>
              {ZODIAC_SIGNS.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.number} · {locale === 'fr' ? s.nameFr : s.nameEn}
                </option>
              ))}
            </select>
          </div>

          {/* Taille */}
          <div className="space-y-2.5 pt-4 border-t border-neutral-200">
            <h2 className="text-[11px] font-bold uppercase tracking-widest text-neutral-500">
              Taille
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {['all', 'S', 'M', 'L', 'XL', 'XXL', 'Unique'].map((sz) => (
                <button
                  key={sz}
                  onClick={() => setSizeFilter(sz)}
                  className={`px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                    sizeFilter === sz
                      ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                      : 'bg-white text-neutral-700 border-neutral-300 hover:border-[#0A0A0A]'
                  }`}
                >
                  {sz === 'all' ? 'Toutes' : sz}
                </button>
              ))}
            </div>
          </div>

          {/* Genre */}
          <div className="space-y-2.5 pt-4 border-t border-neutral-200">
            <h2 className="text-[11px] font-bold uppercase tracking-widest text-neutral-500">
              Coupe / Genre
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all', label: 'Tous' },
                { id: 'homme', label: 'Hommes' },
                { id: 'femme', label: 'Femmes' },
                { id: 'unisexe', label: 'Unisexe' },
              ].map((g) => (
                <button
                  key={g.id}
                  onClick={() => setGender(g.id)}
                  className={`px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                    gender === g.id
                      ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                      : 'bg-white text-neutral-700 border-neutral-300 hover:border-[#0A0A0A]'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          {/* Prix max */}
          <div className="space-y-2.5 pt-4 border-t border-neutral-200">
            <div className="flex justify-between text-xs font-semibold">
              <span className="uppercase tracking-widest text-neutral-500">Prix max</span>
              <span className="tabular-nums">{maxPrice.toLocaleString('fr-FR')} FCFA</span>
            </div>
            <input
              type="range"
              min={5000}
              max={60000}
              step={2500}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-[#0A0A0A]"
            />
          </div>

          {/* Nouveautés & Disponibilité */}
          <div className="pt-4 border-t border-neutral-200 space-y-2.5">
            <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={onlyNew}
                onChange={(e) => setOnlyNew(e.target.checked)}
                className="h-4 w-4 accent-[#0A0A0A]"
              />
              <span>Nouveautés uniquement</span>
            </label>
            <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => setOnlyAvailable(e.target.checked)}
                className="h-4 w-4 accent-[#0A0A0A]"
              />
              <span>En stock uniquement (articles test)</span>
            </label>
          </div>

          <button
            onClick={resetFilters}
            className="text-xs font-bold uppercase tracking-wider text-neutral-500 hover:text-[#E10600] underline cursor-pointer"
          >
            Réinitialiser les filtres
          </button>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          <div className="flex items-center justify-between mb-6 text-xs font-medium text-neutral-500">
            <span className="tabular-nums">{filtered.length} pièce(s)</span>
          </div>

          {filtered.length === 0 ? (
            <div className="border border-neutral-200 py-20 text-center space-y-4">
              <p className="text-sm text-neutral-600">
                Aucune pièce ne correspond à vos critères actuels.
              </p>
              <Button variant="outline" onClick={resetFilters}>
                Réinitialiser
              </Button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
                {filtered.slice(0, visibleCount).map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {visibleCount < filtered.length && (
                <div className="pt-12 text-center">
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => setVisibleCount((c) => c + 6)}
                  >
                    Charger plus ({filtered.length - visibleCount} restantes)
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function CollectionInner() {
  const searchParams = useSearchParams();
  return <CollectionContent key={searchParams.toString()} />;
}

export default function CollectionPage() {
  return (
    <Suspense fallback={<div className="max-w-[1440px] mx-auto px-6 py-20 text-sm">Chargement de la collection...</div>}>
      <CollectionInner />
    </Suspense>
  );
}
