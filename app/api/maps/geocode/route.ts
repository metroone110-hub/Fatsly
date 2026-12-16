import { NextRequest, NextResponse } from 'next/server';

interface ParsedAddressResult {
  formattedAddress: string;
  placeId?: string;
  street: string;
  commune: string;
  city: string;
  country: string;
}

function getServerMapsKey(): string {
  return (
    process.env.GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ||
    ''
  );
}

function extractAddressParts(
  components: Array<{
    longText?: string;
    long_name?: string;
    shortText?: string;
    types?: string[];
  }> = [],
  formattedAddress = ''
): Omit<ParsedAddressResult, 'formattedAddress' | 'placeId'> {
  const findComp = (...wanted: string[]) => {
    const match = components.find((c) =>
      (c.types || []).some((t) => wanted.includes(t))
    );
    return match?.longText || match?.long_name || '';
  };

  const streetNumber = findComp('street_number');
  const route = findComp('route', 'premise', 'point_of_interest');
  const sublocality = findComp(
    'sublocality_level_1',
    'sublocality',
    'neighborhood',
    'administrative_area_level_3'
  );
  const locality = findComp('locality', 'administrative_area_level_2', 'administrative_area_level_1');
  const country = findComp('country') || 'Côte d’Ivoire';

  const street = [streetNumber, route].filter(Boolean).join(' ').trim() || formattedAddress.split(',')[0]?.trim() || '';

  return {
    street,
    commune: sublocality || '',
    city: locality || 'Abidjan',
    country,
  };
}

export async function POST(req: NextRequest) {
  const apiKey = getServerMapsKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Clé Google Maps non configurée sur le serveur.' },
      { status: 503 }
    );
  }

  let body: { lat?: unknown; lng?: unknown; languageCode?: string };
  try {
    body = (await req.json()) as { lat?: unknown; lng?: unknown; languageCode?: string };
  } catch {
    return NextResponse.json({ error: 'Requête JSON invalide' }, { status: 400 });
  }

  const lat = Number(body.lat);
  const lng = Number(body.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return NextResponse.json({ error: 'Coordonnées GPS invalides' }, { status: 400 });
  }

  const languageCode = body.languageCode === 'en' ? 'en' : 'fr';

  // Primary: Geocoding API v4 reverse geocoding endpoint
  try {
    const v4Url = new URL('https://geocode.googleapis.com/v4/geocode/location');
    v4Url.searchParams.set('location.latitude', String(lat));
    v4Url.searchParams.set('location.longitude', String(lng));
    v4Url.searchParams.set('languageCode', languageCode);

    const v4Res = await fetch(v4Url.toString(), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'results.placeId,results.formattedAddress,results.addressComponents',
        'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
      },
      cache: 'no-store',
    });

    if (v4Res.status === 429) {
      return NextResponse.json(
        { error: 'Quota Google Maps dépassé.', status: 'RESOURCE_EXHAUSTED' },
        { status: 429 }
      );
    }

    if (v4Res.ok) {
      const v4Data = (await v4Res.json()) as {
        error?: { status?: string };
        results?: Array<{
          placeId?: string;
          formattedAddress?: string;
          addressComponents?: Array<{
            longText?: string;
            shortText?: string;
            types?: string[];
          }>;
        }>;
      };

      if (v4Data.error?.status === 'RESOURCE_EXHAUSTED') {
        return NextResponse.json(
          { error: 'Quota Google Maps dépassé.', status: 'RESOURCE_EXHAUSTED' },
          { status: 429 }
        );
      }

      const first = v4Data.results?.[0];
      if (first) {
        const parts = extractAddressParts(first.addressComponents || [], first.formattedAddress || '');
        return NextResponse.json({
          result: {
            formattedAddress: first.formattedAddress || '',
            placeId: first.placeId,
            ...parts,
          } satisfies ParsedAddressResult,
        });
      }
    }
  } catch {
    // Fallback below if v4 endpoint is blocked for this key configuration
  }

  // Fallback: standard Geocoding REST API (server-side proxy)
  try {
    const legacyUrl = new URL('https://maps.googleapis.com/maps/api/geocode/json');
    legacyUrl.searchParams.set('latlng', `${lat},${lng}`);
    legacyUrl.searchParams.set('language', languageCode);
    legacyUrl.searchParams.set('key', apiKey);

    const res = await fetch(legacyUrl.toString(), { cache: 'no-store' });
    if (res.status === 429) {
      return NextResponse.json(
        { error: 'Quota Google Maps dépassé.', status: 'RESOURCE_EXHAUSTED' },
        { status: 429 }
      );
    }

    const data = (await res.json()) as {
      status?: string;
      results?: Array<{
        place_id?: string;
        formatted_address?: string;
        address_components?: Array<{
          long_name?: string;
          types?: string[];
        }>;
      }>;
    };

    if (data.status === 'OVER_QUERY_LIMIT') {
      return NextResponse.json(
        { error: 'Quota Google Maps dépassé.', status: 'OVER_QUERY_LIMIT' },
        { status: 429 }
      );
    }

    const first = data.results?.[0];
    if (!first) {
      return NextResponse.json({ result: null });
    }

    const parts = extractAddressParts(
      first.address_components || [],
      first.formatted_address || ''
    );
    return NextResponse.json({
      result: {
        formattedAddress: first.formatted_address || '',
        placeId: first.place_id,
        ...parts,
      } satisfies ParsedAddressResult,
    });
  } catch {
    return NextResponse.json({ error: 'Erreur réseau Geocoding.' }, { status: 502 });
  }
}
