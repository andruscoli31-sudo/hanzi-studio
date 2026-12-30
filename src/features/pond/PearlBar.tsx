// Le venti perle dell'avanzamento, una ogni 5% del traguardo.
import { FORM_INFO, PEARLS } from '../../core/pond/mascot';
import type { MascotForm } from '../../core/pond/mascot';

const MARKS: MascotForm[] = ['carp', 'whiskered', 'dragon'];

/** Le venti perle, con un segno dove cambia la forma. */
export function PearlBar({ pearls }: { pearls: number }) {
  const marks = new Set(MARKS.map((f) => Math.round(FORM_INFO[f].share * PEARLS)));
  return (
    <span className="pearls" aria-hidden="true">
      {Array.from({ length: PEARLS }, (_, i) => (
        <span key={i} data-on={i < pearls} data-mark={marks.has(i + 1)} />
      ))}
    </span>
  );
}
