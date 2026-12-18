'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: 'light' | 'dark' | 'auto';
          callback: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

let cachedSiteKeyPromise: Promise<string> | null = null;

function getTurnstileSiteKey(): Promise<string> {
  if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) {
    return Promise.resolve(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  }
  if (!cachedSiteKeyPromise) {
    cachedSiteKeyPromise = fetch('/api/public-config', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : { turnstileSiteKey: '' }))
      .then((data: { turnstileSiteKey?: string }) => data.turnstileSiteKey || '')
      .catch(() => '');
  }
  return cachedSiteKeyPromise;
}

export function TurnstileWidget({
  onToken,
  className = '',
  compact = false,
  resetSignal = 0,
}: {
  onToken: (token: string) => void;
  className?: string;
  compact?: boolean;
  resetSignal?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onTokenRef = useRef(onToken);
  const widgetIdRef = useRef<string | null>(null);
  const [siteKey, setSiteKey] = useState<string | null>(null);

  useEffect(() => {
    onTokenRef.current = onToken;
  });

  useEffect(() => {
    let active = true;
    void getTurnstileSiteKey().then((key) => {
      if (active) setSiteKey(key);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!siteKey || !containerRef.current) return;

    let cancelled = false;

    const renderWidget = () => {
      if (cancelled || !containerRef.current || !window.turnstile) return;
      if (widgetIdRef.current) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {}
      }
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: 'light',
        callback: (token) => onTokenRef.current(token),
        'expired-callback': () => onTokenRef.current(''),
        'error-callback': () => onTokenRef.current(''),
      });
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[src*="challenges.cloudflare.com/turnstile"]'
      );
      if (!existingScript) {
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        script.onload = renderWidget;
        document.head.appendChild(script);
      } else {
        existingScript.addEventListener('load', renderWidget);
      }
    }

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {}
        widgetIdRef.current = null;
      }
    };
  }, [siteKey]);

  useEffect(() => {
    if (!resetSignal) return;
    onTokenRef.current('');
    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {}
    }
  }, [resetSignal]);

  if (siteKey === null) return null;

  if (!siteKey) {
    return (
      <div
        className={`flex items-center gap-2 px-3 py-2 border border-neutral-200 bg-[#F7F7F7] text-[11px] text-neutral-600 ${className}`}
      >
        <ShieldCheck className="h-3.5 w-3.5 text-[#1F4FD8] shrink-0" />
        <span>
          {compact
            ? 'Protection anti-bot Cloudflare Turnstile prête'
            : 'Protection anti-bot Cloudflare Turnstile prête (ajoutez TURNSTILE_SECRET_KEY & NEXT_PUBLIC_TURNSTILE_SITE_KEY en production)'}
        </span>
      </div>
    );
  }

  return (
    <div className={className}>
      <div ref={containerRef} />
    </div>
  );
}
