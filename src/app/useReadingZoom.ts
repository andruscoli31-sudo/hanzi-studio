// Ingrandimento scelto per i testi di lettura, ricordato sul dispositivo.
import { useState } from 'react';
import { readReadingZoom, saveReadingZoom } from './preferences';

export function useReadingZoom() {
  const [zoom, setZoom] = useState(readReadingZoom);
  const change = (next: number) => {
    saveReadingZoom(next);
    setZoom(next);
  };
  return [zoom, change] as const;
}
