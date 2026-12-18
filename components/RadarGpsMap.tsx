'use client';

// Source: Adapted from Google Maps Platform Code Assist React Autocomplete pattern
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APILoadingStatus,
  AdvancedMarker,
  Map as GoogleMap,
  MapMouseEvent,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Crosshair,
  Footprints,
  Layers,
  MapPin,
  Radio,
  Search,
  Target,
  Timer,
  Users,
} from 'lucide-react';
import {
  GoogleMapsSdkScope,
  reportGmpQuotaExceeded,
  useGoogleMapsConfig,
} from './GoogleMapsWrapper';
import { useRealtime } from '@/lib/realtime-client';
import { ShippingCoordinates } from '@/lib/types';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

export interface SelectedDeliveryLocation {
  street: string;
  commune: string;
  city: string;
  country: string;
  coordinates: ShippingCoordinates;
}

interface RadarGpsMapProps {
  mode: 'showroom' | 'checkout';
  locale?: 'fr' | 'en';
  selectedCoordinates?: ShippingCoordinates;
  onSelectLocation?: (loc: SelectedDeliveryLocation) => void;
  heightClassName?: string;
}

const ABIDJAN_STUDIO = { lat: 5.3578, lng: -3.9631 };

function haversineDistanceMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return Math.round(2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
}

function formatDistance(meters: number | null): string {
  if (meters === null) return '';
  if (meters < 1000) return `${meters} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function extractAddressFromComponents(
  components: google.maps.places.AddressComponent[] | undefined,
  formattedAddress: string
) {
  const pick = (...wanted: string[]) => {
    const match = components?.find((c) => c.types.some((t) => wanted.includes(t)));
    return match?.longText || '';
  };

  const num = pick('street_number');
  const route = pick('route', 'premise', 'point_of_interest');
  const commune = pick(
    'sublocality_level_1',
    'sublocality',
    'neighborhood',
    'administrative_area_level_3'
  );
  const city =
    pick('locality', 'administrative_area_level_2', 'administrative_area_level_1') || 'Abidjan';
  const country = pick('country') || 'Côte d’Ivoire';
  const street =
    [num, route].filter(Boolean).join(' ').trim() ||
    formattedAddress.split(',')[0]?.trim() ||
    '';

  return { street, commune, city, country };
}

function usePlaceAutocomplete(inputString: string, enabled: boolean) {
  const placesLib = useMapsLibrary('places');
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);

  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const trimmed = enabled ? inputString.trim() : '';

  useEffect(() => {
    if (!enabled || !placesLib) return;

    if (trimmed.length < 3) {
      lastFetchedKeyRef.current = null;
      return;
    }

    const requestKey = trimmed;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    let completed = false;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;

      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      setIsLoading(true);
      AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        sessionToken: sessionTokenRef.current,
        locationBias: {
          center: ABIDJAN_STUDIO,
          radius: 45000,
        },
      })
        .then((res) => {
          if (cancelled) return;
          completed = true;
          setSuggestions(res.suggestions || []);
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          completed = true;
          setSuggestions([]);
          setIsLoading(false);
          const msg = String(err);
          if (
            msg.includes('RESOURCE_EXHAUSTED') ||
            msg.includes('OVER_QUERY_LIMIT') ||
            msg.includes('429')
          ) {
            reportGmpQuotaExceeded();
          }
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!completed && lastFetchedKeyRef.current === requestKey) {
        lastFetchedKeyRef.current = null;
      }
    };
  }, [enabled, placesLib, trimmed]);

  const resetSession = useCallback(() => {
    sessionTokenRef.current = null;
    lastFetchedKeyRef.current = null;
    setSuggestions([]);
    setIsLoading(false);
  }, []);

  return {
    placesLib,
    suggestions: trimmed.length >= 3 ? suggestions : [],
    isLoading: trimmed.length >= 3 ? isLoading : false,
    resetSession,
  };
}

function RadarCircleOverlay({
  center,
  radiusMeters,
  visible,
}: {
  center: { lat: number; lng: number };
  radiusMeters: number;
  visible: boolean;
}) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const circleRef = useRef<google.maps.Circle | null>(null);

  useEffect(() => {
    if (!map || !mapsLib) return;

    const circle = new mapsLib.Circle({
      map: visible ? map : null,
      center,
      radius: radiusMeters,
      strokeColor: '#10B981',
      strokeOpacity: 0.95,
      strokeWeight: 2.5,
      fillColor: '#10B981',
      fillOpacity: 0.14,
      clickable: false,
    });
    circleRef.current = circle;

    return () => {
      circle.setMap(null);
      circleRef.current = null;
    };
    // Center & radius updated smoothly via dedicated effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, mapsLib]);

  useEffect(() => {
    const c = circleRef.current;
    if (!c) return;
    c.setCenter(center);
    c.setRadius(radiusMeters);
    c.setMap(visible && map ? map : null);
  }, [center, radiusMeters, visible, map]);

  return null;
}

function RadarGpsMapInner({
  mode,
  locale = 'fr',
  selectedCoordinates,
  onSelectLocation,
  heightClassName,
}: RadarGpsMapProps) {
  const { demand, wsConnected, sendDemandPing } = useRealtime();
  const apiStatus = useApiLoadingStatus();
  const mapLoadFailed =
    apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE;

  const initialPos = selectedCoordinates
    ? { lat: selectedCoordinates.lat, lng: selectedCoordinates.lng }
    : ABIDJAN_STUDIO;

  const [pinPos, setPinPos] = useState<{ lat: number; lng: number }>(initialPos);
  const [cameraCenter, setCameraCenter] = useState<{ lat: number; lng: number }>(initialPos);
  const [zoom, setZoom] = useState(mode === 'showroom' ? 17 : 16);
  const [mapType, setMapType] = useState<'hybrid' | 'roadmap'>('hybrid');
  const [showRadius, setShowRadius] = useState(true);
  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(null);
  const [resolvedAddress, setResolvedAddress] = useState<string>(
    selectedCoordinates?.formattedAddress ||
      (mode === 'showroom' ? 'Cocody Riviera · Abidjan' : 'Pointer votre adresse sur la carte')
  );
  const [query, setQuery] = useState('');
  const [resolving, setResolving] = useState(false);

  const onSelectRef = useRef(onSelectLocation);
  useEffect(() => {
    onSelectRef.current = onSelectLocation;
  });

  const { placesLib, suggestions, isLoading, resetSession } = usePlaceAutocomplete(
    query,
    mode === 'checkout'
  );

  const radiusMeters = mode === 'showroom' ? 140 : 180;
  const distanceMeters = userPos ? haversineDistanceMeters(userPos, pinPos) : null;
  const distanceLabel = formatDistance(distanceMeters);

  const reverseGeocodeCoords = useCallback(
    async (lat: number, lng: number) => {
      if (mode !== 'checkout') return;
      setResolving(true);
      try {
        const res = await fetch('/api/maps/geocode', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lat, lng, languageCode: locale }),
        });

        if (res.status === 429) {
          reportGmpQuotaExceeded();
          toast.error('Limite de requêtes Google Maps atteinte.');
          return;
        }

        const data = (await res.json()) as {
          status?: string;
          result?: {
            formattedAddress?: string;
            placeId?: string;
            street?: string;
            commune?: string;
            city?: string;
            country?: string;
          } | null;
        };

        if (data.status === 'RESOURCE_EXHAUSTED' || data.status === 'OVER_QUERY_LIMIT') {
          reportGmpQuotaExceeded();
          return;
        }

        const r = data.result;
        const label = r?.formattedAddress || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        setResolvedAddress(label);

        onSelectRef.current?.({
          street: r?.street || label,
          commune: r?.commune || '',
          city: r?.city || 'Abidjan',
          country: r?.country || 'Côte d’Ivoire',
          coordinates: {
            lat,
            lng,
            placeId: r?.placeId,
            formattedAddress: r?.formattedAddress,
          },
        });
        toast.success(`Point GPS sélectionné : ${label}`);
      } catch {
        const fallback = `Point GPS (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
        setResolvedAddress(fallback);
        onSelectRef.current?.({
          street: fallback,
          commune: '',
          city: 'Abidjan',
          country: 'Côte d’Ivoire',
          coordinates: { lat, lng },
        });
      } finally {
        setResolving(false);
      }
    },
    [locale, mode]
  );

  const handleSuggestionPick = async (suggestion: google.maps.places.AutocompleteSuggestion) => {
    if (!placesLib || !suggestion.placePrediction) return;
    const place = suggestion.placePrediction.toPlace();
    try {
      await place.fetchFields({
        fields: ['location', 'formattedAddress', 'addressComponents', 'id'],
      });
      if (!place.location) return;
      const lat = place.location.lat();
      const lng = place.location.lng();
      const formattedAddress = place.formattedAddress || suggestion.placePrediction.text.text;
      const parsed = extractAddressFromComponents(place.addressComponents, formattedAddress);

      setPinPos({ lat, lng });
      setCameraCenter({ lat, lng });
      setZoom(17);
      setQuery(formattedAddress);
      setResolvedAddress(formattedAddress);
      resetSession();

      onSelectRef.current?.({
        ...parsed,
        coordinates: {
          lat,
          lng,
          placeId: place.id,
          formattedAddress,
        },
      });
      toast.success('Adresse localisée sur le radar GPS.');
    } catch (err: unknown) {
      const msg = String(err);
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        reportGmpQuotaExceeded();
      }
      toast.error('Impossible de charger ce repère.');
    }
  };

  const handleMapClick = (ev: MapMouseEvent) => {
    if (mode !== 'checkout') return;
    const ll = ev.detail.latLng;
    if (!ll) return;
    setPinPos({ lat: ll.lat, lng: ll.lng });
    void reverseGeocodeCoords(ll.lat, ll.lng);
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      toast.error('Géolocalisation indisponible sur cet appareil.');
      return;
    }
    setResolving(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserPos(next);
        if (mode === 'checkout') {
          setPinPos(next);
          setCameraCenter(next);
          setZoom(17);
          void reverseGeocodeCoords(next.lat, next.lng);
        } else {
          setCameraCenter(next);
          setZoom(16);
          setResolving(false);
          const dist = formatDistance(haversineDistanceMeters(next, pinPos));
          toast.success(`Position GPS détectée (${dist} du Studio FATSLY).`);
        }
      },
      () => {
        setResolving(false);
        toast.error('Autorisation GPS refusée ou signal faible.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleDemandPing = async () => {
    const label = mode === 'checkout' ? resolvedAddress : 'Showroom Abidjan';
    await sendDemandPing(label, pinPos.lat, pinPos.lng);
    toast.success('Demande transmise en temps réel via WebSocket.');
  };

  return (
    <div
      className={cn(
        'relative w-full overflow-hidden rounded-2xl border border-neutral-800 bg-[#0d1117] shadow-2xl',
        heightClassName || (mode === 'showroom' ? 'h-[500px] sm:h-[560px]' : 'h-[470px] sm:h-[520px]')
      )}
    >
      {/* Full-bleed Google Maps Satellite Hybrid Layer */}
      <GoogleMap
        mapId="DEMO_MAP_ID"
        mapTypeId={mapType}
        center={cameraCenter}
        zoom={zoom}
        onCameraChanged={(ev) => {
          setCameraCenter(ev.detail.center);
          setZoom(ev.detail.zoom);
        }}
        onClick={handleMapClick}
        disableDefaultUI
        gestureHandling="greedy"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        <RadarCircleOverlay center={pinPos} radiusMeters={radiusMeters} visible={showRadius} />

        {/* Orange Target Pin Marker */}
        <AdvancedMarker
          position={pinPos}
          draggable={mode === 'checkout'}
          onDragEnd={(ev) => {
            if (mode !== 'checkout') return;
            const lat = ev.latLng?.lat();
            const lng = ev.latLng?.lng();
            if (typeof lat === 'number' && typeof lng === 'number') {
              setPinPos({ lat, lng });
              void reverseGeocodeCoords(lat, lng);
            }
          }}
          title={mode === 'showroom' ? 'FATSLY Studio Abidjan' : 'Point de livraison'}
        >
          <div className="relative flex flex-col items-center cursor-pointer">
            <div className="h-9 w-9 rounded-full bg-[#F97316] border-2 border-white shadow-lg flex items-center justify-center">
              <div className="h-3 w-3 rounded-full bg-white" />
            </div>
            <div className="w-0 h-0 border-l-[6px] border-r-[6px] border-t-[9px] border-l-transparent border-r-transparent border-t-[#F97316] -mt-1" />
          </div>
        </AdvancedMarker>

        {/* Blue User Position Marker */}
        {userPos && (
          <AdvancedMarker position={userPos} title="Vous">
            <div className="h-4 w-4 rounded-full bg-[#3B82F6] border-2 border-white ring-4 ring-[#3B82F6]/40 shadow-lg" />
          </AdvancedMarker>
        )}
      </GoogleMap>

      {mapLoadFailed && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-neutral-950/85 p-6 text-center text-white">
          <div className="max-w-sm space-y-2 text-xs">
            <p className="font-bold uppercase tracking-wider text-[#F97316]">
              Chargement Google Maps impossible
            </p>
            <p className="text-white/75">
              Vérifiez votre connexion réseau ou les autorisations de domaine de votre clé Google Maps Platform.
            </p>
          </div>
        </div>
      )}

      {/* Top-Left Floating Glassmorphism Status Card */}
      <div className="absolute top-3 left-3 right-16 sm:right-auto sm:max-w-[310px] z-20 space-y-2">
        <div className="bg-neutral-950/65 backdrop-blur-md text-white rounded-2xl px-4 py-2.5 border border-white/15 shadow-xl">
          <p className="text-sm font-extrabold tracking-tight truncate">
            {mode === 'showroom' ? 'FATSLY Studio · Cocody Riviera' : 'Livraison GPS · FATSLY'}
          </p>
          <div className="flex items-center gap-2 text-xs mt-0.5 flex-wrap">
            <span className="text-[#10B981] font-bold">Ouvert</span>
            <span className="text-white/40">·</span>
            <span className="text-[#10B981] font-semibold">
              {demand.demandLevel === 'calme'
                ? 'Fluide'
                : demand.demandLevel === 'moderee'
                  ? 'Actif'
                  : 'Intense'}
            </span>
            {distanceLabel && (
              <>
                <span className="text-white/40">·</span>
                <span className="text-white/75 tabular-nums">{distanceLabel}</span>
              </>
            )}
          </div>
          {mode === 'checkout' && (
            <p className="text-[11px] text-white/70 truncate mt-1">
              {resolving ? 'Géolocalisation en cours...' : resolvedAddress}
            </p>
          )}
        </div>

        {/* Places API (New) Search Bar in Checkout Mode */}
        {mode === 'checkout' && (
          <div className="relative">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-white/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher quartier, rue, repère..."
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-neutral-950/75 backdrop-blur-md text-white placeholder:text-white/55 text-xs border border-white/20 focus:outline-none focus:border-[#F97316]"
              />
            </div>

            {(isLoading || suggestions.length > 0) && (
              <div className="mt-1.5 rounded-xl bg-neutral-950/90 backdrop-blur-md border border-white/20 shadow-2xl max-h-48 overflow-y-auto text-white">
                {isLoading && (
                  <div className="px-3 py-2 text-xs text-white/65">Recherche Google Places...</div>
                )}
                {suggestions.map((sug) => {
                  const pred = sug.placePrediction;
                  if (!pred) return null;
                  return (
                    <button
                      type="button"
                      key={pred.placeId || pred.text.text}
                      onClick={() => void handleSuggestionPick(sug)}
                      className="w-full text-left px-3 py-2.5 text-xs hover:bg-white/10 border-b border-white/10 last:border-0 cursor-pointer flex items-start gap-2"
                    >
                      <MapPin className="h-3.5 w-3.5 text-[#F97316] shrink-0 mt-0.5" />
                      <span>{pred.text.text}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right Floating Vertical Control Stack */}
      <div className="absolute top-3 right-3 z-20 bg-neutral-950/60 backdrop-blur-md border border-white/15 rounded-2xl p-1.5 flex flex-col gap-1.5 shadow-xl">
        <button
          type="button"
          onClick={() => {
            setCameraCenter(pinPos);
            setZoom(17);
            void handleDemandPing();
          }}
          title="Recentrer & actualiser la demande"
          aria-label="Recentrer sur le radar"
          className="h-10 w-10 rounded-xl flex items-center justify-center text-[#F97316] hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Target className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => setMapType((t) => (t === 'hybrid' ? 'roadmap' : 'hybrid'))}
          title={mapType === 'hybrid' ? 'Vue plan' : 'Vue satellite'}
          aria-label="Changer le style de carte"
          className="h-10 w-10 rounded-xl flex items-center justify-center text-white/90 hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Layers className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={handleLocateMe}
          disabled={resolving}
          title="Ma position GPS"
          aria-label="Ma position GPS"
          className="h-10 w-10 rounded-xl flex items-center justify-center text-[#38BDF8] hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Crosshair className={cn('h-5 w-5', resolving && 'animate-pulse')} />
        </button>

        <button
          type="button"
          onClick={() => setShowRadius((v) => !v)}
          title="Zone radar"
          aria-label="Afficher ou masquer le cercle radar"
          className={cn(
            'h-10 w-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer',
            showRadius ? 'text-[#10B981] bg-white/10' : 'text-white/75 hover:bg-white/10'
          )}
        >
          <Footprints className="h-5 w-5" />
        </button>
      </div>

      {/* Bottom Glassmorphism Live Demand HUD Card (sits above Google bottom attribution strip) */}
      <div className="absolute bottom-8 left-3 right-3 sm:left-4 sm:right-4 z-20 bg-neutral-950/70 backdrop-blur-md text-white rounded-3xl px-4 py-3.5 border border-white/15 shadow-2xl">
        <div className="w-10 h-1 rounded-full bg-white/35 mx-auto mb-3" />

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="space-y-0.5">
            <p className="text-[11px] font-medium text-white/75 flex items-center justify-center gap-1">
              <Users className="h-3.5 w-3.5 text-[#F97316]" />
              <span>En file</span>
            </p>
            <p className="text-xl sm:text-2xl font-extrabold tabular-nums">
              {demand.pendingCount + demand.activeRequests}
            </p>
          </div>

          <div className="space-y-0.5 border-x border-white/15 px-1">
            <p className="text-[11px] font-medium text-white/75 flex items-center justify-center gap-1">
              <Timer className="h-3.5 w-3.5 text-[#F59E0B]" />
              <span>Attente</span>
            </p>
            <p className="text-xl sm:text-2xl font-extrabold tabular-nums">
              {demand.estimatedWaitMin} min
            </p>
          </div>

          <div className="space-y-0.5">
            <p className="text-[11px] font-medium text-white/75 flex items-center justify-center gap-1">
              <Radio className="h-3.5 w-3.5 text-[#F97316]" />
              <span>Demande</span>
            </p>
            <p className="text-xl sm:text-2xl font-extrabold">{demand.demandLabel}</p>
          </div>
        </div>

        <div className="pt-2.5 mt-2.5 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-3.5">
            <span className="inline-flex items-center gap-1.5 text-white/85">
              <span className="h-2 w-2 rounded-full bg-[#F97316]" />
              <span>Zone ({radiusMeters} m)</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-white/85">
              <span className="h-2 w-2 rounded-full bg-[#3B82F6]" />
              <span>Vous{distanceLabel ? ` (${distanceLabel})` : ''}</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => void handleDemandPing()}
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/85 hover:text-white cursor-pointer"
          >
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                wsConnected ? 'bg-[#10B981]' : 'bg-amber-400'
              )}
            />
            <span>
              {wsConnected ? 'WebSocket Live' : 'Sync Live'} · {demand.onlineClients} connecté(s)
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function RadarGpsMap(props: RadarGpsMapProps) {
  const { mapsApiKey, mapsReady } = useGoogleMapsConfig();

  if (!mapsReady) {
    return (
      <div
        className={cn(
          'w-full rounded-2xl border border-neutral-800 bg-[#0d1117] flex items-center justify-center text-xs text-white/60',
          props.heightClassName || 'h-[500px]'
        )}
      >
        Initialisation du radar GPS...
      </div>
    );
  }

  if (!mapsApiKey) {
    return (
      <div className="w-full rounded-2xl border border-neutral-800 bg-[#0d1117] text-white p-6 space-y-2 text-xs">
        <p className="font-bold uppercase tracking-wider text-[#F97316]">
          Radar GPS Google Maps non actif
        </p>
        <p className="text-white/70">
          Clé Google Maps Platform requise pour afficher l’imagerie satellite et la géolocalisation.
        </p>
      </div>
    );
  }

  return (
    <GoogleMapsSdkScope>
      <RadarGpsMapInner {...props} />
    </GoogleMapsSdkScope>
  );
}
