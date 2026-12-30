// Griglia HSK 3.0: una casella per ogni parola della lista, per livello; le grigie si aggiungono con «Studia».
import { Loading } from '../../app/Quiet';
import { PageHeading } from '../../app/PageHeading';
import { useMemo, useState } from 'react';
import { InteractiveLink } from '../bridge/InteractiveLink';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useData, useRepoQuery } from '../../app/DataContext';
import { useCatalogQuery } from '../../app/useCatalog';
import { useHskIndex } from '../../app/useHskIndex';
import { listPinyin } from '../../core/hskList';
import type { HskEntry } from '../../core/hskList';
import { wordKey } from '../../core/catalogo';
import type { CatalogLevel } from '../../core/catalogo';
import { draftReasons } from '../../core/drafts';
import { Pinyin } from '../../app/Pinyin';
import { Check } from 'lucide-react';
import { ZhNote } from '../../app/ZhNote';

type CellState = 'started' | 'added' | 'missing';

/** Dimensione delle caselle, come nella vecchia app (Piccoli / Medi / Grandi). */
type GridSize = 's' | 'm' | 'l';
const SIZES: GridSize[] = ['s', 'm', 'l'];
/** Righe della griglia orizzontale: la lista scorre a destra, come nella vecchia app ma su più righe. */
const ROWS = [2, 3, 4, 5, 6] as const;
/** Numeri cinesi decorativi accanto ai livelli (nascosti agli screen reader). */
const LEVEL_ZH = ['一', '二', '三', '四', '五', '六'];
const BAND_ZH = '七–九';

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
  zh,
  pickedZh,
  onPick,
}: {
  title: string;
  zh: string;
  pickedZh: string | null;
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
        {title} <ZhNote text={zh} />
      </h2>
      <div className="hsk-group__bar" aria-hidden="true">
        <i style={{ width: `${(started / Math.max(entries.length, 1)) * 100}%` }} />
        <i
          className="hsk-group__bar-added"
          style={{ width: `${(added / Math.max(entries.length, 1)) * 100}%` }}
        />
      </div>
      <p className="muted small hsk-group__progress">
        {t('hsk.progress', { started, added, total: entries.length })}
      </p>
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
                    className={`hsk-cell hsk-cell--missing hanzi${pickedZh === e.zh ? ' hsk-cell--picked' : ''}`}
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
  const { data: catalogWord } = useCatalogQuery(
    async (c) => {
      if (!picked) return null;
      const key = wordKey(picked.zh, picked.py);
      const words = await c.load('lemmi', picked.level as CatalogLevel);
      return words.find((w) => wordKey(w.simplified, w.pinyin) === key) ?? null;
    },
    [picked],
  );
  // La risposta di prima può riferirsi alla casella precedente.
  const known = catalogWord?.simplified === picked?.zh ? catalogWord : null;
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
    const lemma = await repo.studyHskWord(entry.zh);
    setPicked(null);
    setMessage(
      t(lemma && !draftReasons(lemma).length ? 'hsk.studiedComplete' : 'hsk.studied'),
    );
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
        <Loading />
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
          <Link to="/bozze" className="button button--secondary">
            {t('archive.drafts')}
          </Link>
        </div>
      </div>
      <p className="muted">{t('hsk.intro')}</p>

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
              <span className="hsk-levels__zh" aria-hidden="true" lang="zh-CN">
                {LEVEL_ZH[lv - 1]}
              </span>
              <span className="hsk-levels__num">{lv}</span>
            </button>
          ))}
          <button
            type="button"
            className="button button--secondary hsk-levels__band"
            aria-pressed={chosen === 'band'}
            onClick={() => setChosen(chosen === 'band' ? null : 'band')}
          >
            <span className="hsk-levels__zh" aria-hidden="true" lang="zh-CN">
              {BAND_ZH}
            </span>
            <span className="hsk-levels__num">{t('hsk.band')}</span>
          </button>
        </div>
      </div>

      <div className="hsk-sizes" role="group" aria-label={t('hsk.size.label')}>
        <span className="hsk-seg">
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
        </span>
        <span className="hsk-seg">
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
        </span>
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
          zh={chosen === 'band' ? `${BAND_ZH}级` : `${LEVEL_ZH[chosen - 1]}级`}
          pickedZh={picked?.zh ?? null}
          onPick={(e) => {
            setMessage('');
            setPicked(e);
          }}
        />
      )}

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
          <p className="hsk-panel__word">
            <Pinyin text={listPinyin(picked.py)} />{' '}
            <span className="hsk-panel__dash">—</span>{' '}
            <span className="hsk-panel__en">
              {known ? known.meaningsIt.join('; ') : picked.en}
            </span>
          </p>
          <p className="muted small">{t('hsk.sheetSource', { level: picked.level })}</p>
          <p className="muted">{t('hsk.notInList')}</p>
          <p className="muted small">
            {t(known ? 'hsk.studyHintComplete' : 'hsk.studyHint')}
          </p>
          <div className="toolbar">
            <button type="button" className="button" onClick={() => void study(picked)}>
              {t('hsk.study')}
            </button>
            <InteractiveLink zh={picked.zh} />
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
    </section>
  );
}
