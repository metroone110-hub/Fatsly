import type { MetadataRoute } from 'next';
import { ZODIAC_SIGNS } from '@/lib/zodiac-data';
import { INITIAL_PRODUCTS } from '@/lib/catalog-data';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://fatsly.ci';

  const staticRoutes = [
    '',
    '/collection',
    '/signes',
    '/a-propos',
    '/guide-tailles',
    '/livraison-retours',
    '/faq',
    '/contact',
    '/suivi',
    '/mentions-legales',
    '/cgv',
    '/confidentialite',
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: route === '' ? 1 : 0.8,
  }));

  const signRoutes = ZODIAC_SIGNS.map((s) => ({
    url: `${baseUrl}/signes/${s.slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.85,
  }));

  const productRoutes = INITIAL_PRODUCTS.map((p) => ({
    url: `${baseUrl}/produit/${p.slug}`,
    lastModified: new Date(),
    changeFrequency: 'daily' as const,
    priority: 0.9,
  }));

  return [...staticRoutes, ...signRoutes, ...productRoutes];
}
