// «Visto nel mondo reale»: dove si è incontrata la parola in Interactive, con il ritorno a quel punto, e il collegamento per trovarla ancora.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useBridgeQuery } from '../../app/useBridge';
import { ZhNote } from '../../app/ZhNote';
import { InteractiveLink } from './InteractiveLink';
import { SourceLine } from './SourceLine';

const FIRST = 3;

export function EncountersSection({
  zh,
  headingClass,
  beforeLeave,
}: {
  zh: string;
  /** Classe del titolo quando la sezione sta dentro Approfondisci invece che in una scheda. */
  headingClass?: string;
  beforeLeave?: () => Promise<string>;
}) {
  const { t } = useTranslation();
  const [all, setAll] = useState(false);
  const list = useBridgeQuery((b) => b.encounters(zh), [zh]);
  if (!list) return null;
  const shown = all ? list : list.slice(0, FIRST);
  return (
    <section
      className={headingClass ? 'encounters' : 'card encounters'}
      aria-labelledby="encounters-title"
      data-testid="encounters"
    >
      <h2 id="encounters-title" className={headingClass}>
        {t('bridge.encounters.title')} <ZhNote text="真实世界" />
      </h2>
      {list.length === 0 ? (
        <p className="muted">{t('bridge.encounters.none')}</p>
      ) : (
        <ul className="plain-list">
          {shown.map((a) => (
            <li key={a.id}>
              <SourceLine arrival={a} word={zh} beforeLeave={beforeLeave} />
            </li>
          ))}
        </ul>
      )}
      <div className="toolbar">
        {list.length > FIRST && !all && (
          <button
            type="button"
            className="button button--secondary"
            onClick={() => setAll(true)}
          >
            {t('bridge.encounters.all', { count: list.length })}
          </button>
        )}
        <InteractiveLink zh={zh} beforeLeave={beforeLeave}>
          {t(list.length ? 'bridge.encounters.more' : 'bridge.encounters.find')}
        </InteractiveLink>
      </div>
    </section>
  );
}
