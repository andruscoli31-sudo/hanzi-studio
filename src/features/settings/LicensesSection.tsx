// Sezione «Licenze»: fonti dei dati, librerie e servizi usati, con licenza e link, in ordine.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { ChevronDown, Scale } from 'lucide-react';
import licenses from '../../data/licenses.generated.json';

interface LicenseItem {
  name: string;
  version: string;
  license: string;
  url: string;
  kind: 'pacchetto' | 'dato' | 'servizio';
}

const ITEMS = (licenses.items as LicenseItem[]).slice().sort((a, b) => {
  if (a.kind !== b.kind) return a.kind === 'pacchetto' ? 1 : -1;
  return a.name.localeCompare(b.name);
});

/** Apre la sezione quando si arriva con #licenze e la porta in vista. */
export function LicensesSection() {
  const { t } = useTranslation();
  const { hash } = useLocation();
  const ref = useRef<HTMLDetailsElement>(null);
  const [opened, setOpened] = useState(false);
  const open = opened || hash === '#licenze';

  useEffect(() => {
    if (hash !== '#licenze') return;
    ref.current?.scrollIntoView({ block: 'start' });
  }, [hash]);

  const groups = useMemo(
    () => ({
      dati: ITEMS.filter((i) => i.kind === 'dato'),
      servizi: ITEMS.filter((i) => i.kind === 'servizio'),
      pacchetti: ITEMS.filter((i) => i.kind === 'pacchetto'),
    }),
    [],
  );

  const renderList = (items: LicenseItem[]) => (
    <ul className="licenses__list">
      {items.map((i) => (
        <li key={i.name}>
          <strong>{i.name}</strong>
          {i.version !== '—' && i.version !== '?' && (
            <span className="mono small muted"> {i.version}</span>
          )}
          <span className="licenses__name"> · {i.license}</span>
          {i.url && <span className="small muted licenses__url">{i.url}</span>}
        </li>
      ))}
    </ul>
  );

  return (
    <details
      id="licenze"
      ref={ref}
      className="settings-section settings-group"
      data-tone="amber"
      open={open}
      onToggle={(e) => setOpened(e.currentTarget.open)}
    >
      <summary className="settings-section__summary">
        <span className="settings-section__icon" aria-hidden="true">
          <Scale size={20} />
        </span>
        <span className="settings-section__title">{t('settings.licenses.title')}</span>
        <ChevronDown aria-hidden="true" size={20} className="settings-section__chevron" />
      </summary>
      <div className="settings-section__body">
        <div className="card">
          <h2>{t('settings.licenses.dataTitle')}</h2>
          {renderList(groups.dati)}
          <h2>{t('settings.licenses.servicesTitle')}</h2>
          {renderList(groups.servizi)}
          <h2>{t('settings.licenses.packagesTitle')}</h2>
          {renderList(groups.pacchetti)}
        </div>
      </div>
    </details>
  );
}
