import type { Metadata, Viewport } from 'next';
import { Toaster } from 'sonner';
import './globals.css';
import { StoreProvider } from '@/lib/store-context';
import { SmoothScrollProvider } from '@/components/SmoothScrollProvider';
import { CustomCursor } from '@/components/CustomCursor';
import { Header } from '@/components/Header';
import { CartDrawer } from '@/components/CartDrawer';
import { SearchOverlay } from '@/components/SearchOverlay';
import { Footer } from '@/components/Footer';
import { CookieBanner } from '@/components/CookieBanner';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { FatslyPreloader } from '@/components/FatslyPreloader';
import { GoogleMapsProvider } from '@/components/GoogleMapsWrapper';
import { PWACompanion } from '@/components/PWAInstall';
import { RealtimeProvider } from '@/lib/realtime-client';

export const viewport: Viewport = {
  themeColor: '#0A0A0A',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: {
    default: 'FATSLY — Collection Zodiaque Streetwear | Douze Signes. Une Identité.',
    template: '%s | FATSLY',
  },
  description:
    'FATSLY — Collection Zodiaque Streetwear. Douze signes. Une identité. Coton épais, coupe oversize, livraison partout en Côte d’Ivoire et à l’international.',
  openGraph: {
    title: 'FATSLY — Collection Zodiaque Streetwear',
    description:
      'Porte ton signe. Coton épais 280g, coupe oversize. Collection officielle des 12 signes du zodiaque.',
    type: 'website',
    locale: 'fr_FR',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'FATSLY — Collection Zodiaque Streetwear',
    description:
      'Douze signes. Une identité. Coton épais, coupe oversize.',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'FATSLY',
  },
  icons: {
    icon: [
      { url: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const serverMapsApiKey =
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.GOOGLE_MAPS_API_KEY?.trim() ||
    '';

  return (
    <html lang="fr">
      <body suppressHydrationWarning className="min-h-screen flex flex-col bg-white text-[#0A0A0A]">
        <ErrorBoundary>
          <StoreProvider>
            <RealtimeProvider>
              <GoogleMapsProvider initialMapsApiKey={serverMapsApiKey}>
                <FatslyPreloader />
                <SmoothScrollProvider>
                  <CustomCursor />
                  <Header />
                  <main className="flex-1 pt-12 sm:pt-24 pb-16 md:pb-0">
                    {children}
                  </main>
                  <Footer />
                  <CartDrawer />
                  <SearchOverlay />
                  <CookieBanner />
                  <PWACompanion />
                  <Toaster position="bottom-right" richColors mobileOffset={{ bottom: 68 }} />
                </SmoothScrollProvider>
              </GoogleMapsProvider>
            </RealtimeProvider>
          </StoreProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
