// Lente per i testi di lettura: ingrandisce o rimpicciolisce con − e +, e ricorda la scelta sul dispositivo.
import { useTranslation } from 'react-i18next';
import { Minus, Plus, Search } from 'lucide-react';
import { READING_ZOOMS } from './preferences';

export function TextZoom({
  zoom,
  onChange,
}: {
  zoom: number;
  onChange: (next: number) => void;
}) {
  const { t } = useTranslation();
  const i = READING_ZOOMS.indexOf(zoom);
  return (
    <div className="text-zoom" role="group" aria-label={t('zoom.label')}>
      <Search aria-hidden="true" size={18} />
      <button
        type="button"
        onClick={() => onChange(READING_ZOOMS[i - 1])}
        disabled={i <= 0}
        aria-label={t('zoom.smaller')}
      >
        <Minus aria-hidden="true" size={18} />
      </button>
      <output>{Math.round(zoom * 100)}%</output>
      <button
        type="button"
        onClick={() => onChange(READING_ZOOMS[i + 1])}
        disabled={i >= READING_ZOOMS.length - 1}
        aria-label={t('zoom.bigger')}
      >
        <Plus aria-hidden="true" size={18} />
      </button>
    </div>
  );
}
