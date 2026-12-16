// Lista virtualizzata con altezza di riga fissa: disegna solo le righe visibili (scorrimento della pagina).
import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

interface VirtualListProps<T> {
  items: T[];
  /** Altezza di ogni riga in rem (segue la dimensione dei caratteri scelta). */
  rowHeightRem: number;
  getKey: (item: T) => string;
  renderRow: (item: T) => ReactNode;
  label: string;
  overscan?: number;
}

function remToPx(rem: number): number {
  return rem * parseFloat(getComputedStyle(document.documentElement).fontSize || '16');
}

export function VirtualList<T>({
  items,
  rowHeightRem,
  getKey,
  renderRow,
  label,
  overscan = 8,
}: VirtualListProps<T>) {
  const ref = useRef<HTMLUListElement>(null);
  const [rowPx, setRowPx] = useState(() => remToPx(rowHeightRem));
  const [range, setRange] = useState({ start: 0, end: 30 });

  useLayoutEffect(() => {
    const update = () => {
      const el = ref.current;
      if (!el) return;
      const px = remToPx(rowHeightRem);
      setRowPx(px);
      const top = el.getBoundingClientRect().top;
      const start = Math.max(0, Math.floor(-top / px) - overscan);
      const end = Math.min(
        items.length,
        Math.ceil((window.innerHeight - top) / px) + overscan,
      );
      setRange((r) => (r.start === start && r.end === end ? r : { start, end }));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [items.length, rowHeightRem, overscan]);

  const visible = items.slice(range.start, range.end);
  return (
    <ul
      ref={ref}
      className="lemma-list lemma-list--virtual"
      aria-label={label}
      style={{ height: items.length * rowPx }}
    >
      {visible.map((item, i) => {
        const index = range.start + i;
        return (
          <li
            key={getKey(item)}
            aria-setsize={items.length}
            aria-posinset={index + 1}
            style={{
              position: 'absolute',
              top: index * rowPx,
              height: rowPx,
              left: 0,
              right: 0,
            }}
          >
            {renderRow(item)}
          </li>
        );
      })}
    </ul>
  );
}
