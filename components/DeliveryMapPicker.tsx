'use client';

import React from 'react';
import { RadarGpsMap, SelectedDeliveryLocation } from './RadarGpsMap';
import { ShippingCoordinates } from '@/lib/types';

export type { SelectedDeliveryLocation };

interface DeliveryMapPickerProps {
  locale: 'fr' | 'en';
  selectedCoordinates?: ShippingCoordinates;
  onSelectLocation: (loc: SelectedDeliveryLocation) => void;
}

export function DeliveryMapPicker({
  locale,
  selectedCoordinates,
  onSelectLocation,
}: DeliveryMapPickerProps) {
  return (
    <RadarGpsMap
      mode="checkout"
      locale={locale}
      selectedCoordinates={selectedCoordinates}
      onSelectLocation={onSelectLocation}
    />
  );
}
