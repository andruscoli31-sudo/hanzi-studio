// Schede in cima alle pagine unite: ogni vista ha il suo indirizzo (`?vista=`), così si può collegare e il tasto indietro funziona.
import { Link } from 'react-router-dom';

export interface View {
  /** Valore di `vista`; vuoto per la prima scheda. */
  key: string;
  label: string;
  count?: number;
}

export function ViewTabs({
  path,
  label,
  views,
  current,
}: {
  path: string;
  label: string;
  views: readonly View[];
  current: string;
}) {
  return (
    <nav className="pill-tabs view-tabs" aria-label={label}>
      {views.map((v) => (
        <Link
          key={v.key}
          to={v.key ? `${path}?vista=${v.key}` : path}
          className="pill-tab"
          aria-current={v.key === current ? 'page' : undefined}
        >
          {v.label}
          {!!v.count && <span className="pill-tab__count"> {v.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
