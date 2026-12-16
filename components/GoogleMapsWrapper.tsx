'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { APIProvider, APIProviderContext } from '@vis.gl/react-google-maps';
import { useStore } from '@/lib/store-context';

interface GoogleMapsConfigContextValue {
  mapsApiKey: string;
  mapsReady: boolean;
  quotaExceeded: boolean;
}

const GoogleMapsConfigContext = createContext<GoogleMapsConfigContextValue>({
  mapsApiKey: '',
  mapsReady: false,
  quotaExceeded: false,
});

export function useGoogleMapsConfig() {
  return useContext(GoogleMapsConfigContext);
}

export function reportGmpQuotaExceeded() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

let listenersInstalled = false;

function installGlobalGmpQuotaListeners() {
  if (typeof window === 'undefined' || listenersInstalled) return;
  listenersInstalled = true;

  (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  };

  const origError = console.error;
  console.error = (...args: unknown[]) => {
    origError.apply(console, args);
    const msg = args.map((a) => String(a)).join(' ');
    if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  };
}

export function GoogleMapsProvider({
  children,
  initialMapsApiKey = '',
}: {
  children: React.ReactNode;
  initialMapsApiKey?: string;
}) {
  const [mapsApiKey, setMapsApiKey] = useState<string>(initialMapsApiKey);
  const [mapsReady, setMapsReady] = useState<boolean>(Boolean(initialMapsApiKey));
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    installGlobalGmpQuotaListeners();

    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  useEffect(() => {
    if (initialMapsApiKey) return;
    let active = true;
    fetch('/api/public-config', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { mapsApiKey?: string } | null) => {
        if (!active) return;
        setMapsApiKey(data?.mapsApiKey || '');
        setMapsReady(true);
      })
      .catch(() => {
        if (active) setMapsReady(true);
      });

    return () => {
      active = false;
    };
  }, [initialMapsApiKey]);

  const banner = quotaExceeded ? (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  return (
    <GoogleMapsConfigContext.Provider value={{ mapsApiKey, mapsReady, quotaExceeded }}>
      {banner}
      {children}
    </GoogleMapsConfigContext.Provider>
  );
}

export function GoogleMapsSdkScope({ children }: { children: React.ReactNode }) {
  const { mapsApiKey } = useGoogleMapsConfig();
  const { locale } = useStore();
  const existingProvider = useContext(APIProviderContext);

  if (existingProvider || !mapsApiKey) {
    return <>{children}</>;
  }

  return (
    <APIProvider
      apiKey={mapsApiKey}
      language={locale === 'en' ? 'en' : 'fr'}
      region="CI"
    >
      {children}
    </APIProvider>
  );
}
