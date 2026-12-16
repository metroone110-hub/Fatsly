import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const mapsApiKey =
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.GOOGLE_MAPS_API_KEY?.trim() ||
    '';

  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || '';
  const turnstileEnforced = Boolean(
    turnstileSiteKey && process.env.TURNSTILE_SECRET_KEY?.trim()
  );

  return NextResponse.json({
    mapsApiKey,
    turnstileSiteKey,
    turnstileEnforced,
  });
}
