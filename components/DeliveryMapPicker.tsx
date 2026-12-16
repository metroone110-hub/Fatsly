'use client';

// Source: Adapted from Google Maps Platform Code Assist React Autocomplete pattern
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  MapMouseEvent,
  Pin,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { LocateFixed, MapPin, Search } from 'lucide-react';
import {
  GoogleMapsSdkScope,
  reportGmpQuotaExceeded,
  useGoogleMapsConfig,
} from './GoogleMapsWrapper';
import { ShippingCoordinates } from '@/lib/types';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { toast } from 'sonner';

export interface SelectedDeliveryLocation {
  street: string;
  commune: string;
  city: string;
  country: string;
  coordinates: ShippingCoordinates;
}

interface DeliveryMapPickerProps {
  locale: 'fr' | 'en';
  selectedCoordinates?: ShippingCoordinates;
  onSelectLocation: (loc: SelectedDeliveryLocation) => void;
}

const ABIDJAN_DEFAULT = { lat: 5.3484, lng: -4.0072 };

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
  const city = pick('locality', 'administrative_area_level_2', 'administrative_area_level_1') || 'Abidjan';
  const country = pick('country') || 'Côte d’Ivoire';
  const street = [num, route].filter(Boolean).join(' ').trim() || formattedAddress.split(',')[0]?.trim() || '';

  return { street, commune, city, country };
}

function usePlaceAutocomplete(inputString: string) {
  const placesLib = useMapsLibrary('places');
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);

  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const trimmed = inputString.trim();

  useEffect(() => {
    if (!placesLib) return;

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
          center: ABIDJAN_DEFAULT,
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
          if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT') || msg.includes('429')) {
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
  }, [placesLib, trimmed]);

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

function DeliveryMapPickerInner({
  locale,
  selectedCoordinates,
  onSelectLocation,
}: DeliveryMapPickerProps) {
  const [pinPos, setPinPos] = useState<{ lat: number; lng: number }>(
    selectedCoordinates ? { lat: selectedCoordinates.lat, lng: selectedCoordinates.lng } : ABIDJAN_DEFAULT
  );
  const [cameraCenter, setCameraCenter] = useState<{ lat: number; lng: number }>(
    selectedCoordinates ? { lat: selectedCoordinates.lat, lng: selectedCoordinates.lng } : ABIDJAN_DEFAULT
  );
  const [zoom, setZoom] = useState(13);
  const [query, setQuery] = useState('');
  const [resolving, setResolving] = useState(false);

  const onSelectRef = useRef(onSelectLocation);
  useEffect(() => {
    onSelectRef.current = onSelectLocation;
  });

  const { placesLib, suggestions, isLoading, resetSession } = usePlaceAutocomplete(query);

  const reverseGeocodeCoords = useCallback(
    async (lat: number, lng: number) => {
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
          error?: string;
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
        onSelectRef.current({
          street: r?.street || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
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

        if (r?.formattedAddress) {
          toast.success(`Point sélectionné : ${r.formattedAddress}`);
        } else {
          toast.success('Coordonnées GPS enregistrées pour le livreur.');
        }
      } catch {
        onSelectRef.current({
          street: `Point GPS (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
          commune: '',
          city: 'Abidjan',
          country: 'Côte d’Ivoire',
          coordinates: { lat, lng },
        });
      } finally {
        setResolving(false);
      }
    },
    [locale]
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
      setZoom(16);
      setQuery(formattedAddress);
      resetSession();

      onSelectRef.current({
        ...parsed,
        coordinates: {
          lat,
          lng,
          placeId: place.id,
          formattedAddress,
        },
      });
      toast.success('Adresse vérifiée via Google Maps.');
    } catch (err: unknown) {
      const msg = String(err);
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        reportGmpQuotaExceeded();
      }
      toast.error('Impossible de récupérer ce lieu.');
    }
  };

  const handleMapClick = (ev: MapMouseEvent) => {
    const ll = ev.detail.latLng;
    if (!ll) return;
    setPinPos({ lat: ll.lat, lng: ll.lng });
    void reverseGeocodeCoords(ll.lat, ll.lng);
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Géolocalisation non prise en charge sur cet appareil.');
      return;
    }
    setResolving(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setPinPos(next);
        setCameraCenter(next);
        setZoom(16);
        void reverseGeocodeCoords(next.lat, next.lng);
      },
      () => {
        setResolving(false);
        toast.error('Autorisation GPS refusée ou position indisponible.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="border border-neutral-200 bg-[#F7F7F7] p-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 text-[#0A0A0A]">
          <MapPin className="h-4 w-4 text-[#E10600]" />
          <span>
            {locale === 'fr'
              ? 'Pointer mon lieu de livraison (Abidjan & International)'
              : 'Pin Delivery Location'}
          </span>
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleUseMyLocation}
          disabled={resolving}
          className="bg-white h-8 text-[11px]"
        >
          <LocateFixed className="h-3.5 w-3.5" />
          <span>{resolving ? 'Localisation...' : 'Ma position GPS'}</span>
        </Button>
      </div>

      {/* Places API (New) Autocomplete Search */}
      <div className="relative">
        <div className="relative">
          <Search className="h-3.5 w-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              locale === 'fr'
                ? 'Rechercher un quartier, rue, repère (ex: Riviera 3, Plateau...)'
                : 'Search street, district, landmark...'
            }
            className="bg-white pl-9 h-10 text-xs"
          />
        </div>

        {(isLoading || suggestions.length > 0) && (
          <div className="absolute left-0 right-0 top-11 z-30 bg-white border border-neutral-300 shadow-lg max-h-56 overflow-y-auto">
            {isLoading && (
              <div className="px-3 py-2 text-xs text-neutral-500">Recherche Google Places...</div>
            )}
            {suggestions.map((sug) => {
              const pred = sug.placePrediction;
              if (!pred) return null;
              return (
                <button
                  type="button"
                  key={pred.placeId || pred.text.text}
                  onClick={() => void handleSuggestionPick(sug)}
                  className="w-full text-left px-3 py-2.5 text-xs hover:bg-[#F7F7F7] border-b border-neutral-100 last:border-0 cursor-pointer flex items-start gap-2"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#E10600] shrink-0 mt-0.5" />
                  <span>{pred.text.text}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Interactive Google Map with AdvancedMarker */}
      <div className="w-full h-[300px] sm:h-[340px] border border-neutral-300 bg-neutral-100 relative overflow-hidden">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          center={cameraCenter}
          zoom={zoom}
          onCameraChanged={(ev) => {
            setCameraCenter(ev.detail.center);
            setZoom(ev.detail.zoom);
          }}
          onClick={handleMapClick}
          gestureHandling="greedy"
          streetViewControl={false}
          mapTypeControl={false}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          <AdvancedMarker
            position={pinPos}
            draggable
            onDragEnd={(ev) => {
              const lat = ev.latLng?.lat();
              const lng = ev.latLng?.lng();
              if (typeof lat === 'number' && typeof lng === 'number') {
                setPinPos({ lat, lng });
                void reverseGeocodeCoords(lat, lng);
              }
            }}
            title="Point de livraison FATSLY"
          >
            <Pin background="#E10600" borderColor="#0A0A0A" glyphColor="#FFFFFF" />
          </AdvancedMarker>
        </GoogleMap>
      </div>

      <p className="text-[11px] text-neutral-500 flex flex-wrap items-center justify-between gap-2">
        <span>
          Cliquez sur la carte ou déplacez le marqueur rouge pour indiquer votre point exact au livreur.
        </span>
        {selectedCoordinates && (
          <span className="font-mono text-[#1F4FD8] font-semibold tabular-nums">
            GPS : {selectedCoordinates.lat.toFixed(5)}, {selectedCoordinates.lng.toFixed(5)}
          </span>
        )}
      </p>
    </div>
  );
}

export function DeliveryMapPicker(props: DeliveryMapPickerProps) {
  const { mapsApiKey, mapsReady } = useGoogleMapsConfig();

  if (!mapsReady) {
    return (
      <div className="border border-neutral-200 bg-[#F7F7F7] p-6 text-xs text-neutral-500">
        Chargement de Google Maps...
      </div>
    );
  }

  if (!mapsApiKey) {
    return (
      <div className="border border-neutral-200 bg-[#F7F7F7] p-5 text-xs text-neutral-600 space-y-2">
        <p className="font-bold text-[#0A0A0A] uppercase tracking-wider">
          Carte Google Maps non active
        </p>
        <p>
          Ajoutez votre clé Google Maps Platform (`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`) pour activer
          la sélection de repère sur carte.
        </p>
      </div>
    );
  }

  return (
    <GoogleMapsSdkScope>
      <DeliveryMapPickerInner {...props} />
    </GoogleMapsSdkScope>
  );
}
