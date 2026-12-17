// Griglia HSK 3.0: una casella per ogni parola della lista, per livello; le grigie si aggiungono con «Studia».
import { PageHeading } from '../../app/PageHeading';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useData, useRepoQuery } from '../../app/DataContext';
import { useHskIndex } from '../../app/useHskIndex';
import { listPinyin } from '../../core/hskList';
import type { HskEntry } from '../../core/hskList';
import { Pinyin } from '../../app/Pinyin';
import { Check } from 'lucide-react';

type CellState = 'started' | 'added' | 'missing';

/** Dimensione delle caselle, come nella vecchia app (Piccoli / Medi / Grandi). */
type GridSize = 's' | 'm' | 'l';
const SIZES: GridSize[] = ['s', 'm', 'l'];
/** Righe della griglia orizzontale: la lista scorre a destra, come nella vecchia app ma su più righe. */
const ROWS = [2, 3, 4, 5, 6] as const;

/** Le parole di un livello (1–6), o della fascia 7–9. */
function entriesFor(
  groups: Map<number, HskEntry[]>,
  chosen: number | 'band',
): HskEntry[] {
  if (chosen === 'band') {
    return [...groups.entries()]
      .filter(([lv]) => lv >= 7)
      .flatMap(([, list]) => list)
      .sort((a, b) => a.zh.localeCompare(b.zh, 'zh-Hans-CN'));
  }
  return groups.get(chosen) ?? [];
}

function HskLevelGrid({
  title,
  entries,
  stateOf,
  byZh,
  size,
  rows,
  bandNote,
  onPick,
}: {
  title: string;
  rows: number;
  onPick: (entry: HskEntry) => void;
  entries: HskEntry[];
  stateOf: (zh: string) => CellState;
  byZh: Map<string, { lemmaId: string; started: boolean }>;
  size: GridSize;
  bandNote: boolean;
}) {
  const { t } = useTranslation();
  let started = 0;
  let added = 0;
  for (const e of entries) {
    const s = stateOf(e.zh);
    if (s === 'started') started++;
    else if (s === 'added') added++;
  }
  return (
    <section className="card hsk-group" aria-label={title}>
      <h2 className="hsk-group__title">
        {title}{' '}
        <span className="muted small">
          {t('hsk.progress', { started, added, total: entries.length })}
        </span>
      </h2>
      {bandNote && <p className="muted">{t('hsk.bandNote')}</p>}
      <div className="hsk-strip">
        <ul
          className={`hsk-grid hsk-grid--${size}`}
          style={{ gridTemplateRows: `repeat(${rows}, var(--hsk-cell))` }}
          aria-label={title}
        >
          {entries.map((e) => {
            const state = stateOf(e.zh);
            const p = byZh.get(e.zh);
            const label = t(
              state === 'started'
                ? 'hsk.cellStarted'
                : state === 'added'
                  ? 'hsk.cellAdded'
                  : 'hsk.cellMissing',
              { zh: e.zh },
            );
            return (
              <li key={e.zh}>
                {state === 'missing' ? (
                  <button
                    type="button"
                    className="hsk-cell hsk-cell--missing hanzi"
                    lang="zh-CN"
                    aria-label={label}
                    data-state={state}
                    onClick={() => onPick(e)}
                  >
                    {e.zh}
                  </button>
                ) : (
                  <Link
                    to={`/archivio/lemma/${p!.lemmaId}`}
                    className={`hsk-cell hsk-cell--${state} hanzi`}
                    lang="zh-CN"
                    aria-label={label}
                    data-state={state}
                  >
                    {e.zh}
                    {state === 'started' && (
                      <Check className="hsk-cell__check" aria-hidden="true" size={12} />
                    )}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function HskGridPage() {
  const { t } = useTranslation();
  const { repo } = useData();
  const index = useHskIndex();
  const { data: progress } = useRepoQuery((r) => r.listHskProgress(), []);
  /** Livello scelto: 1–6, la fascia 7–9 (come nella vecchia app), o nessuno. */
  const [chosen, setChosen] = useState<number | 'band' | null>(null);
  const [picked, setPicked] = useState<HskEntry | null>(null);
  const [message, setMessage] = useState('');
  const [size, setSize] = useState<GridSize>('m');
  const [rows, setRows] = useState<number>(4);

  const byZh = useMemo(() => {
    const m = new Map<string, { lemmaId: string; started: boolean }>();
    for (const p of progress ?? []) {
      const cur = m.get(p.zh);
      if (!cur || p.started) m.set(p.zh, { lemmaId: p.lemmaId, started: p.started });
    }
    return m;
  }, [progress]);

  const groups = useMemo(() => {
    const out = new Map<number, HskEntry[]>();
    if (!index) return out;
    for (const e of index.byZh.values()) {
      const list = out.get(e.level);
      if (list) list.push(e);
      else out.set(e.level, [e]);
    }
    return out;
  }, [index]);

  const stateOf = (zh: string): CellState => {
    const p = byZh.get(zh);
    return !p ? 'missing' : p.started ? 'started' : 'added';
  };

  const study = async (entry: HskEntry) => {
    await repo.studyHskWord(entry.zh);
    setPicked(null);
    setMessage(t('hsk.studied'));
  };

  if (!index || !progress) {
    return (
      <section>
        <PageHeading
          title={t('hsk.title')}
          section="dict"
          back="/archivio"
          backLabel={t('common.back')}
        />
        <p>{t('common.loading')}</p>
      </section>
    );
  }

  return (
    <section>
      <div className="page-head">
        <PageHeading
          title={t('hsk.title')}
          section="dict"
          back="/archivio"
          backLabel={t('common.back')}
        />
        <div className="toolbar">
          <Link to="/archivio" className="button button--secondary">
            {t('nav.archive')}
          </Link>
          <Link to="/archivio/bozze" className="button button--secondary">
            {t('archive.drafts')}
          </Link>
        </div>
      </div>
      <p className="muted">{t('hsk.intro')}</p>

      <div className="hsk-sizes" role="group" aria-label={t('hsk.size.label')}>
        {SIZES.map((sz) => (
          <button
            key={sz}
            type="button"
            className="button button--secondary"
            aria-pressed={size === sz}
            onClick={() => setSize(sz)}
          >
            {t(`hsk.size.${sz}`)}
          </button>
        ))}
        <span className="muted small">{t('hsk.rows.label')}</span>
        {ROWS.map((r) => (
          <button
            key={r}
            type="button"
            className="button button--secondary"
            aria-pressed={rows === r}
            onClick={() => setRows(r)}
          >
            {r}
          </button>
        ))}
      </div>

      <div className="card hsk-legend" aria-label={t('hsk.legend.title')}>
        <span>
          <span
            className="hsk-cell hsk-cell--started hsk-cell--sample"
            aria-hidden="true"
          />{' '}
          {t('hsk.legend.started')}
        </span>
        <span>
          <span
            className="hsk-cell hsk-cell--added hsk-cell--sample"
            aria-hidden="true"
          />{' '}
          {t('hsk.legend.added')}
        </span>
        <span>
          <span
            className="hsk-cell hsk-cell--missing hsk-cell--sample"
            aria-hidden="true"
          />{' '}
          {t('hsk.legend.missing')}
        </span>
      </div>

      {message && (
        <p className="status--ok" role="status" data-testid="hsk-message">
          {message}
        </p>
      )}

      {picked && (
        <div className="card hsk-panel" role="dialog" aria-label={picked.zh}>
          <p className="hsk-panel__hanzi hanzi" lang="zh-CN">
            {picked.zh}
          </p>
          <p>
            <Pinyin text={listPinyin(picked.py)} /> — {picked.en}
          </p>
          <p className="muted small">{t('hsk.sheetSource', { level: picked.level })}</p>
          <p className="muted">{t('hsk.notInList')}</p>
          <p className="muted small">{t('hsk.studyHint')}</p>
          <div className="toolbar">
            <button type="button" className="button" onClick={() => void study(picked)}>
              {t('hsk.study')}
            </button>
            <button
              type="button"
              className="button button--secondary"
              onClick={() => setPicked(null)}
            >
              {t('hsk.close')}
            </button>
          </div>
        </div>
      )}

      <div className="card hsk-levels" aria-labelledby="hsk-levels-title">
        <h2 id="hsk-levels-title" className="hsk-levels__title">
          {t('hsk.levelsTitle')}
        </h2>
        <div className="hsk-levels__row" role="group" aria-label={t('hsk.levelsTitle')}>
          {[1, 2, 3, 4, 5, 6].map((lv) => (
            <button
              key={lv}
              type="button"
              className="button button--secondary hsk-levels__button"
              aria-pressed={chosen === lv}
              onClick={() => setChosen(chosen === lv ? null : lv)}
            >
              {lv}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="button button--secondary hsk-levels__band"
          aria-pressed={chosen === 'band'}
          onClick={() => setChosen(chosen === 'band' ? null : 'band')}
        >
          {t('hsk.band')}
        </button>
      </div>

      {chosen !== null && (
        <HskLevelGrid
          key={String(chosen)}
          title={chosen === 'band' ? t('hsk.band') : t('hsk.level', { level: chosen })}
          entries={entriesFor(groups, chosen)}
          stateOf={stateOf}
          byZh={byZh}
          size={size}
          rows={rows}
          bandNote={chosen === 'band'}
          onPick={(e) => {
            setMessage('');
            setPicked(e);
          }}
        />
      )}
    </section>
  );
}
