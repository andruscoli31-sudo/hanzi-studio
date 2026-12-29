// Pagina Statistiche: indicatori di base calcolati in locale (solo numeri, barre in CSS e griglia di costanza).
import { InteractiveLink } from '../bridge/InteractiveLink';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useRepoQuery } from '../../app/DataContext';
import { computeStats } from '../../core/stats';
import { isListable, lemmasForTile, summaryTiles } from '../../core/statsTiles';
import { meaningText } from '../../core/lemmaText';
import {
  CONSOLIDATED_DAYS,
  consolidatedByWeek,
  hskWordRows,
  wordStateCounts,
} from '../../core/statsBoxes';
import { groupStates, knowledgeOf } from '../../core/reader';
import type { Knowledge } from '../../core/reader';
import type { HskWordRow } from '../../core/statsBoxes';
import { useState } from 'react';
import type { HskRow, StatsSummary } from '../../core/stats';
import type { Lemma, ReviewRecord, SrsState } from '../../core/model';
import { COMPETENCIES } from '../../core/model';
import { outcomesByCompetency } from '../../core/approfondimento';
import { dailyOutcomes } from '../../core/statsCharts';
import { PointsStats } from '../points/PointsStats';
import { ConfusedPairs } from './ConfusedPairs';
import { DailyOutcomesChart, HorizontalBars } from './StatsCharts';
import type { BarRow } from './StatsCharts';
import type { TFunction } from 'i18next';
import type { ArchiveRepository } from '../../data/repository';
import { TILE_ZH, TITLE_ZH } from './statsZh';

/** Parola cinese decorativa in corsivo: fuori dal nome accessibile del titolo o della voce. */
function Zh({ text }: { text: string | undefined }) {
  if (!text) return null;
  return (
    <span className="stats-zh" aria-hidden="true" lang="zh-CN">
      {text}
    </span>
  );
}

interface StatsView {
  reviews: ReviewRecord[];
  summary: StatsSummary;
  lemmaById: Map<string, Lemma>;
  lemmas: Lemma[];
  states: SrsState[];
  now: Date;
}

async function loadStats(repo: ArchiveRepository): Promise<StatsView> {
  const now = new Date();
  const data = await repo.loadStatsData(now);
  return {
    reviews: [...data.reviews],
    summary: computeStats(data, now),
    lemmaById: new Map(data.lemmas.map((l) => [l.id, l])),
    lemmas: data.lemmas,
    states: data.states,
    now,
  };
}

/** Barra semplice: larghezza proporzionale, il valore è sempre scritto anche in testo. */
function Bar({ value, max, label }: { value: number; max: number; label: string }) {
  const percent = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="stat-bar" role="img" aria-label={label}>
      <div className="stat-bar__fill" style={{ width: `${percent}%` }} />
    </div>
  );
}

/** Scheda di un livello HSK: tocco per aprire l'elenco delle sue parole, con filtro di testo. */
function HskRowView({
  row,
  open,
  onToggle,
  lemmas,
  states,
}: {
  row: HskRow;
  open: boolean;
  onToggle: () => void;
  lemmas: Lemma[];
  states: SrsState[];
}) {
  const { t } = useTranslation();
  const label = row.level ? `HSK ${row.level}` : t('stats.hsk.noLevel');
  const value = t('stats.hsk.learnedOf', { learned: row.learned, total: row.total });
  return (
    <li className="stat-row" data-testid={`hsk-${row.level ?? 'none'}`}>
      <button
        type="button"
        className="stat-row__button"
        aria-expanded={open}
        onClick={onToggle}
      >
        <span className="stat-row__label">{label}</span>
        <span className="stat-row__value">{value}</span>
        <Bar value={row.learned} max={row.total} label={`${label}: ${value}`} />
      </button>
      {open && <HskWords level={row.level} lemmas={lemmas} states={states} />}
    </li>
  );
}

function knowledgeLabel(k: HskWordRow['knowledge'], t: (key: string) => string): string {
  if (k === 'known') return t('stats.boxes.known');
  if (k === 'learning') return t('stats.boxes.learning');
  return t('stats.boxes.new');
}

function HskWords({
  level,
  lemmas,
  states,
}: {
  level: number | null;
  lemmas: Lemma[];
  states: SrsState[];
}) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState('');
  const rows = hskWordRows(lemmas, states, level, filter);
  return (
    <div className="hsk-words">
      <label className="field">
        <span className="field__label">{t('stats.hsk.filter')}</span>
        <input
          className="input"
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </label>
      <ul className="plain-list" data-testid="hsk-words">
        {rows.map((r) => (
          <li key={r.lemma.id}>
            <Link to={`/archivio/lemma/${r.lemma.id}`}>
              <span className="hanzi" lang="zh-Hans">
                {r.lemma.simplified}
              </span>{' '}
              <span className="pinyin" lang="zh-Latn-pinyin">
                {r.lemma.pinyin}
              </span>{' '}
              <span className="muted small">{knowledgeLabel(r.knowledge, t)}</span>
            </Link>
            <InteractiveLink zh={r.lemma.simplified} variant="icon" />
          </li>
        ))}
      </ul>
      {rows.length === 0 && <p className="muted">{t('stats.hsk.noMatch')}</p>}
    </div>
  );
}

type Box = 'new' | 'learning' | 'known' | 'hard';

/** Tre riquadri cliccabili: parole per stato, consolidate nel tempo, più difficili. */
function WordBoxes({
  lemmas,
  states,
  lemmaById,
  errors,
  now,
}: {
  lemmas: Lemma[];
  states: SrsState[];
  lemmaById: Map<string, Lemma>;
  errors: StatsSummary['errors'];
  now: Date;
}) {
  const { t } = useTranslation();
  const [box, setBox] = useState<Box | null>('hard');
  const counts = wordStateCounts(lemmas, states);
  const weeks = consolidatedByWeek(lemmas, states, now);
  const maxWeek = Math.max(1, ...weeks);
  const listed =
    box && box !== 'hard'
      ? lemmas
          .filter((l) => !l.archived)
          .map((lemma) => ({ lemma, knowledge: knowledgeOfLemma(lemma.id, states) }))
          .filter((r) => r.knowledge === box)
      : [];
  const toggle = (b: Box) => setBox((cur) => (cur === b ? null : b));
  return (
    <>
      <div className="word-boxes">
        <button
          type="button"
          className="word-box"
          aria-pressed={box === 'new'}
          onClick={() => toggle('new')}
        >
          <span className="word-box__value">{counts.new}</span>
          <span>{t('stats.boxes.new')}</span>
        </button>
        <button
          type="button"
          className="word-box"
          aria-pressed={box === 'learning'}
          onClick={() => toggle('learning')}
        >
          <span className="word-box__value">{counts.learning}</span>
          <span>{t('stats.boxes.learning')}</span>
        </button>
        <button
          type="button"
          className="word-box"
          aria-pressed={box === 'known'}
          onClick={() => toggle('known')}
        >
          <span className="word-box__value">{counts.known}</span>
          <span>{t('stats.boxes.known')}</span>
        </button>
        <button
          type="button"
          className="word-box"
          aria-pressed={box === 'hard'}
          onClick={() => toggle('hard')}
        >
          <span className="word-box__value">{errors.length}</span>
          <span>{t('stats.boxes.hard')}</span>
        </button>
      </div>

      {box && box !== 'hard' && (
        <ul className="plain-list" data-testid="box-words">
          {listed.map((r) => (
            <li key={r.lemma.id}>
              <Link to={`/archivio/lemma/${r.lemma.id}`}>
                <span className="hanzi" lang="zh-Hans">
                  {r.lemma.simplified}
                </span>{' '}
                <span className="pinyin" lang="zh-Latn-pinyin">
                  {r.lemma.pinyin}
                </span>
              </Link>
              <InteractiveLink zh={r.lemma.simplified} variant="icon" />
            </li>
          ))}
          {listed.length === 0 && <li className="muted">{t('stats.boxes.empty')}</li>}
        </ul>
      )}

      <h3>{t('stats.boxes.overTime')}</h3>
      <div
        className="week-bars"
        role="img"
        aria-label={t('stats.boxes.overTimeLabel', { weeks: weeks.join(', ') })}
      >
        {weeks.map((n, i) => (
          <div key={i} className="week-bars__col">
            <div
              className="week-bars__bar"
              style={{ height: `${Math.round((n / maxWeek) * 100)}%` }}
            />
            <span className="small">{n}</span>
          </div>
        ))}
      </div>
      <p className="muted small">{t('stats.boxes.overTimeHint')}</p>

      {box === 'hard' && <ErrorList errors={errors} lemmaById={lemmaById} />}
    </>
  );
}

function knowledgeOfLemma(id: string, states: SrsState[]): Knowledge {
  return knowledgeOf(id, groupStates(states), CONSOLIDATED_DAYS);
}

function ErrorList({
  errors,
  lemmaById,
}: {
  errors: StatsSummary['errors'];
  lemmaById: Map<string, Lemma>;
}) {
  const { t } = useTranslation();
  if (errors.length === 0)
    return <p data-testid="errors-empty">{t('stats.errors.empty')}</p>;
  return (
    <ol className="stat-errors" data-testid="errors-list">
      {errors.map((e) => {
        const lemma = lemmaById.get(e.lemmaId);
        if (!lemma) return null;
        return (
          <li key={e.lemmaId}>
            <Link to={`/archivio/lemma/${lemma.id}`} className="stat-errors__lemma">
              <span className="stat-errors__hanzi" lang="zh-Hans">
                {lemma.simplified}
              </span>
              <span className="pinyin" lang="zh-Latn-pinyin">
                {lemma.pinyin}
              </span>
            </Link>
            <span className="stat-errors__count">
              {t('stats.errors.again', { count: e.again })}
            </span>
            <InteractiveLink zh={lemma.simplified} variant="icon" />
          </li>
        );
      })}
    </ol>
  );
}

function dayLabel(date: string, lang: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(lang, {
    day: 'numeric',
    month: 'long',
  });
}

function level(count: number): 0 | 1 | 2 | 3 {
  if (count === 0) return 0;
  if (count < 5) return 1;
  if (count < 15) return 2;
  return 3;
}

/** Avanzamento HSK: livelli 1–6 e la fascia 7–9 (come nella vecchia app). */
function hskBands(s: StatsSummary): { label: string; learned: number; total: number }[] {
  const rows = s.hsk.levels;
  const sum = (levels: number[]) =>
    rows
      .filter((r) => r.level !== null && levels.includes(r.level))
      .reduce(
        (acc, r) => ({ learned: acc.learned + r.learned, total: acc.total + r.total }),
        {
          learned: 0,
          total: 0,
        },
      );
  const out = [1, 2, 3, 4, 5, 6].map((lv) => ({ label: `HSK ${lv}`, ...sum([lv]) }));
  return [...out, { label: 'HSK 7–9', ...sum([7, 8, 9]) }];
}

/** Parole per stato: nuova, in apprendimento, consolidata, da recuperare (con errori ricorrenti). */
function stateRows(
  lemmas: readonly Lemma[],
  states: readonly SrsState[],
  s: StatsSummary,
  t: TFunction,
): BarRow[] {
  const c = wordStateCounts(lemmas, states);
  const active = Math.max(1, c.new + c.learning + c.known);
  const row = (label: string, value: number, color: string): BarRow => ({
    label,
    percent: Math.round((value * 100) / active),
    detail: String(value),
    color,
  });
  return [
    row(t('stats.charts.byState.new'), c.new, 'var(--color-text-muted)'),
    row(t('stats.charts.byState.learning'), c.learning, 'var(--comp-pinyin)'),
    row(t('stats.charts.byState.known'), c.known, 'var(--sec-stats)'),
    row(t('stats.charts.byState.toRecover'), s.toRecoverIds.length, 'var(--sec-train)'),
  ];
}

/** Parole consolidate per settimana: quattro settimane, la più vecchia per prima. */
function WeekBars({
  lemmas,
  states,
  now,
}: {
  lemmas: readonly Lemma[];
  states: readonly SrsState[];
  now: Date;
}) {
  const { t } = useTranslation();
  const weeks = consolidatedByWeek(lemmas, states, now, 4);
  const max = Math.max(1, ...weeks);
  return (
    <HorizontalBars
      title={t('stats.charts.consolidated.title')}
      rows={weeks.map((n, i) => ({
        label: t('stats.charts.consolidated.week', { count: 3 - i }),
        percent: Math.round((n * 100) / max),
        detail: String(n),
        color: 'var(--sec-stats)',
      }))}
    />
  );
}

/** Apertura editoriale: totale dei lemmi in grande e barra composta nuove / in apprendimento / consolidate. */
function StatsHero({
  total,
  streak,
  lemmas,
  states,
}: {
  total: number;
  streak: number;
  lemmas: readonly Lemma[];
  states: readonly SrsState[];
}) {
  const { t } = useTranslation();
  const c = wordStateCounts(lemmas, states);
  const parts = [
    { key: 'new', value: c.new },
    { key: 'learning', value: c.learning },
    { key: 'known', value: c.known },
  ];
  const sum = Math.max(1, c.new + c.learning + c.known);
  return (
    <div className="stats-hero" data-testid="stats-hero">
      <p className="stats-hero__head">
        <span className="stats-hero__total">{total}</span>
        <span className="stats-hero__text">
          <b>{t('stats.hero.total')}</b>
          <span>{t('stats.hero.streak', { count: streak })}</span>
        </span>
      </p>
      <div className="stats-hero__stack" aria-hidden="true">
        {parts.map((p) => (
          <i
            key={p.key}
            className={`stats-hero__part stats-hero__part--${p.key}`}
            style={{
              flexGrow: p.value,
              flexBasis: p.value > 0 ? `${(p.value * 100) / sum}%` : 0,
            }}
          />
        ))}
      </div>
      <ul className="stats-hero__legend">
        {parts.map((p) => (
          <li key={p.key}>
            <i
              className={`stats-hero__dot stats-hero__part--${p.key}`}
              aria-hidden="true"
            />
            {p.value} {t(`stats.tiles.${p.key}`)}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function StatsPage() {
  const { t, i18n } = useTranslation();
  const { data } = useRepoQuery(loadStats, []);
  const [openLevel, setOpenLevel] = useState<number | 'none' | undefined>(undefined);
  const [tab, setTab] = useState<'andamento' | 'hsk'>('andamento');
  const [period, setPeriod] = useState<7 | 14 | 30>(30);
  const [tileKey, setTileKey] = useState<string | null>(null);

  if (!data) {
    return (
      <section>
        <h1 className="sr-only">{t('nav.stats')}</h1>
        <p>{t('common.loading')}</p>
      </section>
    );
  }

  const { summary: s, lemmaById, lemmas, states, now, reviews } = data;
  const todayKey = s.grid[s.grid.length - 1]?.date;

  return (
    <section className="stats">
      <h1 className="sr-only">{t('nav.stats')}</h1>
      <p className="muted">{t('stats.intro')}</p>
      <p>
        <Link to="/statistiche/approfondimento">{t('stats.deep.open')}</Link>
      </p>

      <div className="pill-tabs" role="group" aria-label={t('stats.tabs.label')}>
        <button
          type="button"
          className="pill-tab"
          aria-pressed={tab === 'andamento'}
          onClick={() => setTab('andamento')}
        >
          {t('stats.tabs.progress')}
        </button>
        <button
          type="button"
          className="pill-tab"
          aria-pressed={tab === 'hsk'}
          onClick={() => setTab('hsk')}
        >
          {t('stats.tabs.hskWords')}
        </button>
      </div>

      {tab === 'andamento' && (
        <>
          <StatsHero
            total={s.lemmas.total}
            streak={s.streak}
            lemmas={lemmas}
            states={states}
          />
          <h2 className="stats__section-title">
            {t('stats.hero.summary')}
            <Zh text={TITLE_ZH['stats.hero.summary']} />
          </h2>
          <ul className="stat-tiles" aria-label={t('stats.tiles.label')}>
            {summaryTiles(s, lemmas, states, now).map((tile) => {
              const body = (
                <>
                  <Zh text={TILE_ZH[tile.key]} />
                  <span className="stat-tile__value">{tile.value}</span>
                  <span className="stat-tile__label">{t(`stats.tiles.${tile.key}`)}</span>
                </>
              );
              return (
                <li key={tile.key} className="stat-tile" data-tile={tile.key}>
                  {isListable(tile.key) ? (
                    <button
                      type="button"
                      className="stat-tile__button"
                      aria-pressed={tileKey === tile.key}
                      onClick={() => setTileKey(tileKey === tile.key ? null : tile.key)}
                    >
                      {body}
                    </button>
                  ) : (
                    body
                  )}
                </li>
              );
            })}
          </ul>
          {tileKey && isListable(tileKey) && (
            <section
              className="card"
              data-testid="tile-words"
              aria-labelledby="tile-words-title"
            >
              <h2 id="tile-words-title">
                {t(`stats.tiles.${tileKey}`)} ·{' '}
                {
                  lemmasForTile(tileKey, {
                    lemmas,
                    states,
                    toRecoverIds: s.toRecoverIds,
                    now,
                  }).length
                }
              </h2>
              <ul className="plain-list">
                {lemmasForTile(tileKey, {
                  lemmas,
                  states,
                  toRecoverIds: s.toRecoverIds,
                  now,
                }).map((l) => (
                  <li key={l.id}>
                    <Link to={`/archivio/lemma/${l.id}`} className="hanzi" lang="zh-Hans">
                      {l.simplified}
                    </Link>{' '}
                    <span className="muted small">{meaningText(l)}</span>
                    <InteractiveLink zh={l.simplified} variant="icon" />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <p className="muted small" data-testid="stats-summary-line">
            {t('stats.tiles.summaryLine', {
              minutes: s.minutes7,
              answers: s.counts.last30,
            })}
          </p>
          <div className="stats__charts">
            <section className="card" aria-labelledby="chart-daily">
              <h2 id="chart-daily">
                {t('stats.charts.daily.title')}
                <Zh text={TITLE_ZH['stats.charts.daily.title']} />
              </h2>
              <label className="field">
                <span className="field__label">{t('stats.period.label')}</span>
                <select
                  className="input"
                  value={period}
                  onChange={(e) => setPeriod(Number(e.target.value) as 7 | 14 | 30)}
                >
                  <option value={7}>{t('stats.period.week')}</option>
                  <option value={14}>{t('stats.period.twoWeeks')}</option>
                  <option value={30}>{t('stats.period.month')}</option>
                </select>
              </label>
              <DailyOutcomesChart rows={dailyOutcomes(reviews, now, period)} />
            </section>

            <PointsStats />
            <section className="card" aria-labelledby="chart-retention">
              <h2 id="chart-retention">
                {t('stats.charts.retention.title')}
                <Zh text={TITLE_ZH['stats.charts.retention.title']} />
              </h2>
              <HorizontalBars
                title={t('stats.charts.retention.title')}
                rows={COMPETENCIES.map((c) => {
                  const row = outcomesByCompetency(reviews).find(
                    (a) => a.competency === c,
                  );
                  return {
                    label: t(`study.competency.${c}`),
                    percent: row ? row.retention : null,
                    detail: row ? `${row.retention}%` : '–',
                    color: `var(--comp-${c})`,
                  };
                })}
              />
              <p className="muted small">{t('stats.charts.retention.hint')}</p>
            </section>

            <section className="card" aria-labelledby="stats-confused">
              <h2 id="stats-confused">
                {t('confusion.title')}
                <Zh text={TITLE_ZH['confusion.title']} />
              </h2>
              <p className="muted small">{t('confusion.hint')}</p>
              <ConfusedPairs />
            </section>

            <section className="card" aria-labelledby="chart-infinite">
              <h2 id="chart-infinite">
                {t('stats.charts.infinite.title')}
                <Zh text={TITLE_ZH['stats.charts.infinite.title']} />
              </h2>
              <ul className="stat-tiles">
                <li className="stat-tile">
                  <span className="stat-tile__value">{s.extra.last30}</span>
                  <span className="stat-tile__label">
                    {t('stats.charts.infinite.answers')}
                  </span>
                </li>
                <li className="stat-tile">
                  <span className="stat-tile__value">–</span>
                  <span className="stat-tile__label">
                    {t('stats.charts.infinite.correct')}
                  </span>
                </li>
                <li className="stat-tile">
                  <span className="stat-tile__value">–</span>
                  <span className="stat-tile__label">
                    {t('stats.charts.infinite.words')}
                  </span>
                </li>
              </ul>
              <p className="muted small">{t('stats.charts.infinite.hint')}</p>
            </section>

            <section className="card" aria-labelledby="chart-hsk">
              <h2 id="chart-hsk">
                {t('stats.charts.hskProgress.title')}
                <Zh text={TITLE_ZH['stats.charts.hskProgress.title']} />
              </h2>
              <HorizontalBars
                title={t('stats.charts.hskProgress.title')}
                rows={hskBands(s).map((b) => ({
                  label: b.label,
                  percent: b.total > 0 ? Math.round((b.learned * 100) / b.total) : 0,
                  detail: `${b.learned}/${b.total}`,
                  color: 'var(--sec-stats)',
                }))}
              />
            </section>

            <section className="card" aria-labelledby="chart-states">
              <h2 id="chart-states">
                {t('stats.charts.byState.title')}
                <Zh text={TITLE_ZH['stats.charts.byState.title']} />
              </h2>
              <HorizontalBars
                title={t('stats.charts.byState.title')}
                rows={stateRows(lemmas, states, s, t)}
              />
            </section>

            <section className="card" aria-labelledby="chart-consolidated">
              <h2 id="chart-consolidated">
                {t('stats.charts.consolidated.title')}
                <Zh text={TITLE_ZH['stats.charts.consolidated.title']} />
              </h2>
              <WeekBars lemmas={lemmas} states={states} now={now} />
            </section>
          </div>
        </>
      )}

      <div className="stats__grid">
        {tab === 'andamento' && (
          <div className="card" aria-labelledby="stats-summary">
            <h2 id="stats-summary">
              {t('stats.summary.title')}
              <Zh text={TITLE_ZH['stats.summary.title']} />
            </h2>
            <dl className="info-list">
              <dt>{t('stats.summary.total')}</dt>
              <dd data-testid="lemmas-total">{s.lemmas.total}</dd>
              <dt>{t('stats.summary.active')}</dt>
              <dd data-testid="lemmas-active">{s.lemmas.active}</dd>
              <dt>{t('stats.summary.archived')}</dt>
              <dd data-testid="lemmas-archived">{s.lemmas.archived}</dd>
            </dl>
          </div>
        )}

        {tab === 'hsk' && (
          <div className="card" aria-labelledby="stats-hsk">
            <h2 id="stats-hsk">
              {t('stats.hsk.title')}
              <Zh text={TITLE_ZH['stats.hsk.title']} />
            </h2>
            <p className="muted small">{t('stats.hsk.hint')}</p>
            <ul className="plain-list stat-rows">
              {s.hsk.levels.map((row) => (
                <HskRowView
                  key={row.level}
                  row={row}
                  open={openLevel === row.level}
                  onToggle={() =>
                    setOpenLevel(
                      openLevel === row.level ? undefined : (row.level ?? undefined),
                    )
                  }
                  lemmas={lemmas}
                  states={states}
                />
              ))}
              {s.hsk.noLevel.total > 0 && (
                <HskRowView
                  row={s.hsk.noLevel}
                  open={openLevel === 'none'}
                  onToggle={() => setOpenLevel(openLevel === 'none' ? undefined : 'none')}
                  lemmas={lemmas}
                  states={states}
                />
              )}
            </ul>
          </div>
        )}

        {tab === 'andamento' && (
          <>
            <div className="card" aria-labelledby="stats-review">
              <h2 id="stats-review">
                {t('stats.review.title')}
                <Zh text={TITLE_ZH['stats.review.title']} />
              </h2>
              <dl className="info-list">
                <dt>{t('stats.review.today')}</dt>
                <dd data-testid="reviews-today">{s.counts.today}</dd>
                <dt>{t('stats.review.last7')}</dt>
                <dd data-testid="reviews-7">{s.counts.last7}</dd>
                <dt>{t('stats.review.last30')}</dt>
                <dd data-testid="reviews-30">{s.counts.last30}</dd>
                <dt>{t('stats.review.quality')}</dt>
                <dd data-testid="quality">
                  {s.quality.percent === null
                    ? t('stats.review.insufficient', { count: s.quality.trials })
                    : t('stats.review.qualityValue', {
                        percent: s.quality.percent,
                        count: s.quality.trials,
                      })}
                </dd>
                <dt>{t('stats.review.overdue')}</dt>
                <dd data-testid="due-overdue">{s.due.overdue}</dd>
                <dt>{t('stats.review.next7')}</dt>
                <dd data-testid="due-next7">{s.due.next7}</dd>
              </dl>
              <p className="muted small">{t('stats.review.hint')}</p>
            </div>

            <div className="card" aria-labelledby="stats-extra">
              <h2 id="stats-extra">
                {t('stats.extra.title')}
                <Zh text={TITLE_ZH['stats.extra.title']} />
              </h2>
              <dl className="info-list">
                <dt>{t('stats.review.today')}</dt>
                <dd data-testid="extra-today">{s.extra.today}</dd>
                <dt>{t('stats.review.last7')}</dt>
                <dd data-testid="extra-7">{s.extra.last7}</dd>
                <dt>{t('stats.review.last30')}</dt>
                <dd data-testid="extra-30">{s.extra.last30}</dd>
              </dl>
              <p className="muted small">{t('stats.extra.hint')}</p>
            </div>

            <div className="card" aria-labelledby="stats-production">
              <h2 id="stats-production">
                {t('stats.production.title')}
                <Zh text={TITLE_ZH['stats.production.title']} />
              </h2>
              <dl className="info-list">
                <dt>{t('stats.production.total')}</dt>
                <dd data-testid="production-total">{s.production.total}</dd>
                <dt>{t('stats.production.correct')}</dt>
                <dd data-testid="production-correct">{s.production.correct}</dd>
                <dt>{t('stats.production.wrong')}</dt>
                <dd data-testid="production-wrong">{s.production.wrong}</dd>
                <dt>{t('stats.production.unverified')}</dt>
                <dd data-testid="production-unverified">{s.production.unverified}</dd>
                <dt>{t('stats.production.contests')}</dt>
                <dd data-testid="production-contests">{s.production.contests}</dd>
              </dl>
            </div>

            <div className="card" aria-labelledby="stats-consistency">
              <h2 id="stats-consistency">
                {t('stats.consistency.title')}
                <Zh text={TITLE_ZH['stats.consistency.title']} />
              </h2>
              <dl className="info-list">
                <dt>{t('stats.consistency.streak')}</dt>
                <dd data-testid="streak">
                  {t('stats.consistency.days', { count: s.streak })}
                </dd>
                <dt>{t('stats.consistency.active')}</dt>
                <dd data-testid="active-days">
                  {t('stats.consistency.activeOf', {
                    count: s.activeDays,
                    total: s.grid.length,
                  })}
                </dd>
              </dl>
              <ol className="activity-grid" aria-label={t('stats.consistency.gridLabel')}>
                {s.grid.map((day) => (
                  <li
                    key={day.date}
                    className="activity-grid__cell"
                    data-level={level(day.count)}
                    data-today={day.date === todayKey ? 'true' : undefined}
                    title={`${dayLabel(day.date, i18n.language)}: ${t('stats.consistency.answers', { count: day.count })}`}
                  >
                    <span className="sr-only">
                      {dayLabel(day.date, i18n.language)}:{' '}
                      {t('stats.consistency.answers', { count: day.count })}
                    </span>
                  </li>
                ))}
              </ol>
              <p className="muted small">{t('stats.consistency.legend')}</p>
            </div>

            <div className="card" aria-labelledby="stats-time">
              <h2 id="stats-time">
                {t('stats.time.title')}
                <Zh text={TITLE_ZH['stats.time.title']} />
              </h2>
              <dl className="info-list">
                <dt>{t('stats.time.last7')}</dt>
                <dd data-testid="minutes-7">
                  {t('stats.time.minutes', { count: s.minutes7 })}
                </dd>
              </dl>
              <p className="muted small">{t('stats.time.hint')}</p>
            </div>
          </>
        )}

        {tab === 'hsk' && (
          <div className="card" aria-labelledby="stats-boxes">
            <h2 id="stats-boxes">
              {t('stats.boxes.title')}
              <Zh text={TITLE_ZH['stats.boxes.title']} />
            </h2>
            <WordBoxes
              lemmas={lemmas}
              states={states}
              lemmaById={lemmaById}
              errors={s.errors}
              now={now}
            />
          </div>
        )}
      </div>
    </section>
  );
}
