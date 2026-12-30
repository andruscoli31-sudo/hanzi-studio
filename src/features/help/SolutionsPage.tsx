// Soluzioni ai problemi più comuni: ogni voce spiega che cosa fare e porta al punto giusto dell'app.
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { VoiceCheck } from '../../app/VoiceCheck';
import { AskUs, HelpHead } from './HelpParts';

export function SolutionsPage() {
  const { t } = useTranslation();
  const { hash } = useLocation();
  const wanted = decodeURIComponent(hash.slice(1));
  useEffect(() => {
    if (wanted) document.getElementById(wanted)?.scrollIntoView({ block: 'center' });
  }, [wanted]);

  const items: { id: string; extra?: ReactNode }[] = [
    { id: 'voce', extra: <VoiceCheck /> },
    { id: 'troppe', extra: <Go to="/impostazioni" label={t('nav.settings')} /> },
    {
      id: 'sparite',
      extra: <Go to="/archivio/import-export" label={t('archive.importExport')} />,
    },
    {
      id: 'dispositivi',
      extra: (
        <Go
          to="/impostazioni?apri=interactive"
          label={t('settings.groups.interactive')}
        />
      ),
    },
    { id: 'lenta' },
    {
      id: 'memoria',
      extra: <Go to="/archivio/import-export" label={t('help.export')} />,
    },
    { id: 'sbagliata', extra: <Go to="/archivio" label={t('nav.archive')} /> },
  ];
  return (
    <section className="help">
      <HelpHead title={t('help.solutions.title')} back="/aiuto" />
      <p>{t('help.solutions.intro')}</p>
      {items.map(({ id, extra }) => (
        <details key={id} id={id} className="help-faq" open={wanted === id || undefined}>
          <summary>{t(`help.solutions.${id}.q`)}</summary>
          <ol>
            {(t(`help.solutions.${id}.steps`, { returnObjects: true }) as string[]).map(
              (s) => (
                <li key={s}>{s}</li>
              ),
            )}
          </ol>
          {extra}
        </details>
      ))}
      <AskUs kind="problema" />
    </section>
  );
}

function Go({ to, label }: { to: string; label: string }) {
  return (
    <Link className="button button--secondary" to={to}>
      {label}
    </Link>
  );
}
