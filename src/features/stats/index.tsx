// Pagina Statistiche: indicatori di base calcolati in locale (una schermata di sintesi, il resto in gruppi che si aprono).
import { Loading } from '../../app/Quiet';
import { InteractiveLink } from '../bridge/InteractiveLink';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useRepoQuery } from '../../app/DataContext';
import { computeStats } from '../../core/stats';
import { isListable, lemmasForTile, summaryTiles } from '../../core/statsTiles';
import { meaningText } from '../../core/lemmaText';
import { consolidatedByWeek, hskWordRows, wordStateCounts } from '../../core/statsBoxes';
import type { HskWordRow } from '../../core/statsBoxes';
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { HskRow, StatsSummary } from '../../core/stats';
import type { Lemma, ReviewRecord, SrsState } from '../../core/model';
import { COMPETENCIES } from '../../core/model';
import { outcomesByCompetency } from '../../core/approfondimento';
import { dailyOutcomes } from '../../core/statsCharts';
import { PointsStats } from '../points/PointsStats';
import { usePointsToday } from '../points/usePoints';
import { ConfusedPairs } from './ConfusedPairs';
import { DailyOutcomesChart, HorizontalBars } from './StatsCharts';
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

/** Righe con un numero; quelle con un elenco si aprono sulle loro parole. */
function Tiles({
  keys,
  data,
  label,
}: {
  keys: readonly string[];
  data: StatsView;
  label: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<string | null>(null);
  const { summary: s, lemmas, states, now } = data;
  const tiles = summaryTiles(s, lemmas, states, now).filter((x) => keys.includes(x.key));
  const words =
    open && isListable(open)
      ? lemmasForTile(open, { lemmas, states, toRecoverIds: s.toRecoverIds, now })
      : null;
  return (
    <>
      <ul className="stat-tiles" aria-label={label}>
        {tiles.map((tile) => {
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
                  aria-pressed={open === tile.key}
                  onClick={() => setOpen(open === tile.key ? null : tile.key)}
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
      {words && (
        <section className="card" data-testid="tile-words" aria-labelledby="tile-words">
          <h3 id="tile-words">
            {t(`stats.tiles.${open}`)} · {words.length}
          </h3>
          <ul className="plain-list">
            {words.map((l) => (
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
    </>
  );
}

/** Un gruppo chiuso: il contenuto si calcola e si disegna solo quando si apre. */
function Fold({
  id,
  open = false,
  children,
}: {
  id: string;
  open?: boolean;
  children: () => ReactNode;
}) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(open);
  return (
    <details
      className="stats-fold"
      open={shown}
      onToggle={(e) => setShown(e.currentTarget.open)}
    >
      <summary>
        <span className="stats-fold__title">{t(`stats.folds.${id}.title`)}</span>
        <Zh text={TITLE_ZH[`stats.folds.${id}.title`]} />
        <span className="stats-fold__hint">{t(`stats.folds.${id}.hint`)}</span>
      </summary>
      {shown && <div className="stats-fold__body">{children()}</div>}
    </details>
  );
}

/** Ricordate e qualità per ogni abilità, una accanto all'altra. */
function Skills({ reviews }: { reviews: readonly ReviewRecord[] }) {
  const { t } = useTranslation();
  const rows = outcomesByCompetency(reviews);
  const bars = (key: 'retention' | 'quality') =>
    COMPETENCIES.map((c) => {
      const row = rows.find((a) => a.competency === c);
      return {
        label: t(`study.competency.${c}`),
        percent: row ? row[key] : null,
        detail: row ? `${row[key]}%` : '–',
        color: `var(--comp-${c})`,
      };
    });
  return (
    <>
      <div className="card">
        <h3>{t('stats.charts.retention.title')}</h3>
        <HorizontalBars
          title={t('stats.charts.retention.title')}
          rows={bars('retention')}
        />
        <p className="muted small">{t('stats.charts.retention.hint')}</p>
      </div>
      <div className="card" data-testid="chart-quality">
        <h3>{t('stats.charts.quality.title')}</h3>
        <HorizontalBars title={t('stats.charts.quality.title')} rows={bars('quality')} />
        <p className="muted small">{t('stats.charts.quality.hint')}</p>
      </div>
    </>
  );
}

/** Le parole per livello HSK: un tocco su un livello apre le sue parole. */
function HskLevels({ data }: { data: StatsView }) {
  const { t } = useTranslation();
  const [openLevel, setOpenLevel] = useState<number | 'none' | undefined>(undefined);
  const { summary: s, lemmas, states } = data;
  return (
    <div className="card" aria-labelledby="stats-hsk">
      <h3 id="stats-hsk">{t('stats.hsk.title')}</h3>
      <p className="muted small">{t('stats.hsk.hint')}</p>
      <ul className="plain-list stat-rows">
        {s.hsk.levels.map((row) => (
          <HskRowView
            key={row.level}
            row={row}
            open={openLevel === row.level}
            onToggle={() =>
              setOpenLevel(openLevel === row.level ? undefined : (row.level ?? undefined))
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
  );
}

/** I numeri di prima schermata: quanto c'è da fare e come sta andando. */
const KEY_TILES = ['overdue', 'toRecover', 'learned7', 'srsCorrect'];
const WORD_TILES = ['total', 'new', 'learning', 'known', 'forgotten', 'learned30'];

export function StatsPage() {
  const { t, i18n } = useTranslation();
  const { data } = useRepoQuery(loadStats, []);
  // Punti nascosti dalle Impostazioni: il gruppo non compare.
  const points = usePointsToday();
  const [period, setPeriod] = useState<7 | 14 | 30>(30);

  if (!data) {
    return (
      <section>
        <h1 className="sr-only">{t('nav.stats')}</h1>
        <Loading />
      </section>
    );
  }

  const { summary: s, lemmaById, lemmas, states, now, reviews } = data;
  const todayKey = s.grid[s.grid.length - 1]?.date;

  return (
    <section className="stats">
      <h1 className="sr-only">{t('nav.stats')}</h1>
      <StatsHero
        total={s.lemmas.total}
        streak={s.streak}
        lemmas={lemmas}
        states={states}
      />
      <Tiles keys={KEY_TILES} data={data} label={t('stats.tiles.label')} />
      <section className="card stats__daily" aria-labelledby="chart-daily">
        <div className="stats__daily-head">
          <h2 id="chart-daily">{t('stats.charts.daily.title')}</h2>
          <label>
            <span className="sr-only">{t('stats.period.label')}</span>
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
        </div>
        <DailyOutcomesChart rows={dailyOutcomes(reviews, now, period)} />
      </section>

      <Fold id="words">
        {() => (
          <>
            <Tiles keys={WORD_TILES} data={data} label={t('stats.folds.words.title')} />
            <div className="card">
              <h3>{t('stats.errors.title')}</h3>
              <ErrorList errors={s.errors} lemmaById={lemmaById} />
            </div>
            <div className="card">
              <h3>{t('confusion.title')}</h3>
              <p className="muted small">{t('confusion.hint')}</p>
              <ConfusedPairs />
            </div>
            <div className="card">
              <h3>{t('stats.charts.consolidated.title')}</h3>
              <WeekBars lemmas={lemmas} states={states} now={now} />
            </div>
          </>
        )}
      </Fold>
      <Fold id="hsk">{() => <HskLevels data={data} />}</Fold>
      <Fold id="skills">{() => <Skills reviews={reviews} />}</Fold>
      <Fold id="habit">
        {() => (
          <>
            <div className="card" aria-labelledby="stats-consistency">
              <h3 id="stats-consistency">{t('stats.consistency.title')}</h3>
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
              <h3 id="stats-time">{t('stats.time.title')}</h3>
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
      </Fold>
      {points && <Fold id="points">{() => <PointsStats />}</Fold>}
      <Fold id="numbers">
        {() => (
          <>
            <div className="card" aria-labelledby="stats-review">
              <h3 id="stats-review">{t('stats.review.title')}</h3>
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
            <div className="card" aria-labelledby="stats-summary">
              <h3 id="stats-summary">{t('stats.summary.title')}</h3>
              <dl className="info-list">
                <dt>{t('stats.summary.total')}</dt>
                <dd data-testid="lemmas-total">{s.lemmas.total}</dd>
                <dt>{t('stats.summary.active')}</dt>
                <dd data-testid="lemmas-active">{s.lemmas.active}</dd>
                <dt>{t('stats.summary.archived')}</dt>
                <dd data-testid="lemmas-archived">{s.lemmas.archived}</dd>
              </dl>
            </div>
            <div className="card" aria-labelledby="stats-extra">
              <h3 id="stats-extra">{t('stats.extra.title')}</h3>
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
              <h3 id="stats-production">{t('stats.production.title')}</h3>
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
          </>
        )}
      </Fold>
    </section>
  );
}
