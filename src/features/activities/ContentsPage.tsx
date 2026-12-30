// Archivio dei contenuti preparati dall'AI: oggi, da riprendere, in arrivo, completati.
import { Loading } from '../../app/Quiet';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, ChevronRight, Plus } from 'lucide-react';
import { useRepoQuery } from '../../app/DataContext';
import { useToday } from '../../app/useToday';
import { isStarted } from '../../core/activities';
import type { ActivityShelf, ShelvedActivity } from '../../core/activities';
import { dayDate } from '../../core/day';

const SHELVES: ActivityShelf[] = ['today', 'missed', 'coming', 'done'];
/** Materiale su misura ricevuto dall'AI, per tipo. */
const MATERIALS = [
  'texts',
  'sentences',
  'exercises',
  'grammar',
  'etymology',
  'curiosities',
] as const;
/** Completati mostrati subito; gli altri si aprono con un tocco. */
const PAGE = 20;

export function ContentsPage() {
  const { t } = useTranslation();
  const today = useToday();
  const { data: rows } = useRepoQuery((r) => r.listActivities(), [today]);
  const [limit, setLimit] = useState(PAGE);
  if (!rows) return <Loading />;
  return (
    <section className="contents">
      <h1>{t('contents.title')}</h1>
      <p className="muted">{t('contents.intro')}</p>
      <Link className="button" to="/brain">
        <Plus aria-hidden="true" size={18} /> {t('contents.add')}
      </Link>
      {rows.length === 0 && (
        <p className="contents__empty" data-testid="contents-empty">
          {t('contents.empty')}
        </p>
      )}
      {SHELVES.map((shelf) => {
        const all = rows.filter((r) => r.shelf === shelf);
        if (!all.length) return null;
        // In arrivo: il più vicino per primo.
        const list = shelf === 'coming' ? [...all].reverse() : all.slice(0, limit);
        return (
          <section key={shelf} data-testid={`contents-${shelf}`}>
            <h2>
              {t(`contents.shelf.${shelf}`)} <span className="muted">{all.length}</span>
            </h2>
            {shelf === 'missed' && (
              <p className="muted small">{t('contents.missedHint')}</p>
            )}
            <ul className="contents__list">
              {list.map((r) => (
                <Row key={r.activity.id} row={r} />
              ))}
            </ul>
            {all.length > list.length && (
              <button
                type="button"
                className="button button--secondary"
                onClick={() => setLimit(limit + PAGE)}
              >
                {t('contents.showMore')}
              </button>
            )}
          </section>
        );
      })}
      <section>
        <h2>{t('ai.materials')}</h2>
        <nav aria-label={t('ai.materials')} className="archive-index">
          {MATERIALS.map((sec) => (
            <Link key={sec} to={`/materiale/${sec}`} className="archive-index__link">
              <span>{t(`materials.section.${sec}`)}</span>
              <ChevronRight
                aria-hidden="true"
                size={15}
                className="archive-index__arrow"
              />
            </Link>
          ))}
        </nav>
      </section>
    </section>
  );
}

function Row({ row: { activity: a, progress, shelf } }: { row: ShelvedActivity }) {
  const { t, i18n } = useTranslation();
  const day = a.day
    ? dayDate(a.day).toLocaleDateString(i18n.language, { day: 'numeric', month: 'long' })
    : '';
  const right = progress?.answers.filter((x) => x.correct).length ?? 0;
  const state =
    shelf === 'done'
      ? progress?.answers.length
        ? t('activities.score', { right, total: progress.answers.length })
        : t('activities.done')
      : isStarted(progress)
        ? t('contents.started', {
            step: Math.min(progress!.step + 1, 1 + a.questions.length),
            total: 1 + a.questions.length,
          })
        : t('activities.minutes', { count: a.minutes });
  return (
    <li>
      <Link to={`/attivita/${encodeURIComponent(a.id)}`} className="contents__row">
        <span className="contents__zh" lang="zh-CN">
          {a.title.zh || a.title.it}
        </span>
        <span className="contents__it">{a.title.zh ? a.title.it : ''}</span>
        <span className="contents__meta">
          {[t(`activities.kind.${a.kind}`), day].filter(Boolean).join(', ')}
        </span>
        <span className="contents__state">
          {shelf === 'done' && <Check aria-hidden="true" size={16} />} {state}
        </span>
      </Link>
    </li>
  );
}
