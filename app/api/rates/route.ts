import { NextResponse } from 'next/server';

interface CachedRates {
  fcfaPerEur: number;
  fcfaPerUsd: number;
  updatedAt: string;
  live: boolean;
  expiresAt: number;
}

const FALLBACK_RATES: CachedRates = {
  fcfaPerEur: 655.957,
  fcfaPerUsd: 605,
  updatedAt: new Date().toISOString(),
  live: false,
  expiresAt: 0,
};

let memoryCache: CachedRates | null = null;
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

export async function GET() {
  const now = Date.now();
  if (memoryCache && memoryCache.expiresAt > now) {
    return NextResponse.json({
      base: 'XOF',
      fcfaPerEur: memoryCache.fcfaPerEur,
      fcfaPerUsd: memoryCache.fcfaPerUsd,
      updatedAt: memoryCache.updatedAt,
      live: memoryCache.live,
    });
  }

  const customApiKey = process.env.EXCHANGE_RATE_API_KEY?.trim();
  const endpoint = customApiKey
    ? `https://v6.exchangerate-api.com/v6/${encodeURIComponent(customApiKey)}/latest/XOF`
    : 'https://open.er-api.com/v6/latest/XOF';

  try {
    const res = await fetch(endpoint, { next: { revalidate: 3600 } });
    if (res.ok) {
      const payload = (await res.json()) as {
        result?: string;
        rates?: Record<string, number>;
        conversion_rates?: Record<string, number>;
        time_last_update_utc?: string;
      };
      const table = payload.rates || payload.conversion_rates;
      const eurPerXof = table?.EUR;
      const usdPerXof = table?.USD;

      if (
        typeof eurPerXof === 'number' &&
        eurPerXof > 0 &&
        typeof usdPerXof === 'number' &&
        usdPerXof > 0
      ) {
        const fcfaPerEur = Number((1 / eurPerXof).toFixed(3));
        const fcfaPerUsd = Number((1 / usdPerXof).toFixed(2));
        memoryCache = {
          fcfaPerEur,
          fcfaPerUsd,
          updatedAt: payload.time_last_update_utc || new Date().toISOString(),
          live: true,
          expiresAt: now + SIX_HOURS_MS,
        };
        return NextResponse.json({
          base: 'XOF',
          fcfaPerEur: memoryCache.fcfaPerEur,
          fcfaPerUsd: memoryCache.fcfaPerUsd,
          updatedAt: memoryCache.updatedAt,
          live: true,
        });
      }
    }
  } catch {
    // Fall back safely to BCEAO parity & USD reference
  }

  return NextResponse.json({
    base: 'XOF',
    fcfaPerEur: FALLBACK_RATES.fcfaPerEur,
    fcfaPerUsd: FALLBACK_RATES.fcfaPerUsd,
    updatedAt: FALLBACK_RATES.updatedAt,
    live: false,
  });
}
