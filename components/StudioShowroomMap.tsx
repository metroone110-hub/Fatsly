'use client';

import React, { useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin } from 'lucide-react';
import { GoogleMapsSdkScope, useGoogleMapsConfig } from './GoogleMapsWrapper';

const STUDIO_COORDS = { lat: 5.3578, lng: -3.9631 };

function StudioShowroomMapInner() {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(true);

  return (
    <div className="space-y-2">
      <div className="w-full h-[340px] border border-neutral-200 bg-neutral-100 relative overflow-hidden">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={STUDIO_COORDS}
          defaultZoom={14}
          gestureHandling="cooperative"
          streetViewControl={false}
          mapTypeControl={false}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          <AdvancedMarker
            ref={markerRef}
            position={STUDIO_COORDS}
            onClick={() => setInfoOpen(true)}
            title="FATSLY Studio Abidjan"
          >
            <Pin background="#0A0A0A" borderColor="#E10600" glyphColor="#FFFFFF" />
          </AdvancedMarker>

          {infoOpen && marker && (
            <InfoWindow anchor={marker} maxWidth={240} onCloseClick={() => setInfoOpen(false)}>
              <div className="space-y-1 p-1 text-[#0A0A0A]">
                <p className="text-xs font-extrabold uppercase tracking-wider">FATSLY Studio</p>
                <p className="text-[11px] text-neutral-600">
                  Cocody Riviera, Abidjan, Côte d’Ivoire
                </p>
                <p className="text-[11px] text-neutral-500">Lun–Sam : 09h30 – 19h00</p>
              </div>
            </InfoWindow>
          )}
        </GoogleMap>
      </div>
      <div className="flex items-center justify-between text-xs text-neutral-500">
        <span>Cocody Riviera · Retrait sur rendez-vous</span>
        <a
          href="https://www.google.com/maps/search/?api=1&query=5.3578,-3.9631"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-[#0A0A0A] hover:underline"
        >
          <span>Itinéraire Google Maps</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}

export function StudioShowroomMap() {
  const { mapsApiKey, mapsReady } = useGoogleMapsConfig();

  if (!mapsReady) {
    return (
      <div className="w-full h-[340px] bg-[#F7F7F7] border border-neutral-200 flex items-center justify-center text-xs text-neutral-500">
        Chargement de la carte du studio...
      </div>
    );
  }

  if (!mapsApiKey) {
    return (
      <div className="w-full h-[260px] bg-[#F7F7F7] border border-neutral-200 p-6 flex flex-col justify-between">
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-[#E10600]" />
            <span>FATSLY Studio · Cocody Riviera</span>
          </p>
          <p className="text-xs text-neutral-600">
            Abidjan, Côte d’Ivoire · Retrait showroom & expéditions express 24–48h.
          </p>
        </div>
        <a
          href="https://www.google.com/maps/search/?api=1&query=5.3578,-3.9631"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider underline"
        >
          <span>Ouvrir dans Google Maps</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    );
  }

  return (
    <GoogleMapsSdkScope>
      <StudioShowroomMapInner />
    </GoogleMapsSdkScope>
  );
}
