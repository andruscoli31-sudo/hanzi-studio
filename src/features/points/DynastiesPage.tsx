// Pagina delle dinastie: manifesto di oggi, scala con la collezione, giorno migliore, sfide della settimana e traguardi.
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useData, useRepoQuery } from '../../app/DataContext';
import { useToday } from '../../app/useToday';
import { useStudySettings } from '../../app/useStudySettings';
import { COINS } from '../../core/pond/coins';
import { Coins } from '../pond/Coins';
import { useMascotOn } from '../pond/usePond';
import { milestones, weekStart, weeklyChallenges } from '../../core/challenges';
import type { Challenge } from '../../core/challenges';
import { addDays, dayDate } from '../../core/day';
import { DYNASTIES, climb, dynastyCollection } from '../../core/dynasties';
import type { DynastyId } from '../../core/dynasties';
import type { Competency } from '../../core/model';
import type { PointsHistory } from '../../data/repository';
import { DynastyLadder, DynastyPoster, DynastySheet } from './DynastyViews';

const SHEET = 'scheda';

export function DynastiesPage() {
  const { t } = useTranslation();
  const { repo } = useData();
  const today = useToday();
  const { data } = useRepoQuery((r) => r.loadPointsHistory(), [today]);
  const { settings } = useStudySettings();
  return (
    <section className="dynasties-page">
      <h1>
        {t('dynasties.title')}{' '}
        <span className="dynasties-page__zh">
          <span lang="zh-CN">朝代</span> <span className="pinyin">cháodài</span>
        </span>
      </h1>
      {data && !data.shown && (
        <p>
          {t('points.unavailable')}{' '}
          <button
            type="button"
            className="button"
            onClick={() => void repo.setPointsShown(true)}
          >
            {t('points.show')}
          </button>
        </p>
      )}
      {data?.shown && settings && (
        <Dynasties data={data} competencies={settings.competencies} />
      )}
    </section>
  );
}

function Dynasties({
  data,
  competencies,
}: {
  data: PointsHistory;
  competencies: readonly Competency[];
}) {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const goalOf = new Map(data.days.map((d) => [d.id, d.goal]));
  const days = [...data.byDay].map(([id, points]) => ({
    id,
    points: id === data.day ? data.total : points,
    goal: goalOf.get(id) ?? data.goal,
  }));
  if (!data.byDay.has(data.day))
    days.push({ id: data.day, points: data.total, goal: data.goal });
  const collection = dynastyCollection(days);
  const best = days.reduce<(typeof days)[number] | null>(
    (a, d) => (d.points > (a?.points ?? 0) ? d : a),
    null,
  );
  const challenges = weeklyChallenges({
    day: data.day,
    scored: data.history,
    goalDays: days.filter((d) => d.points >= d.goal).map((d) => d.id),
    competencies,
  });
  const miles = milestones(
    data.consolidated,
    Math.max(0, ...data.days.map((d) => d.consolidated ?? 0)),
  );
  const date = (id: string) =>
    dayDate(id).toLocaleDateString(i18n.language, { day: 'numeric', month: 'long' });
  const open = DYNASTIES.find((d) => d.id === params.get(SHEET));
  const collected = DYNASTIES.filter((d) => collection[d.id] > 0).length;

  return (
    <>
      <DynastyPoster points={data.total} goal={data.goal} />
      <p className="dynasties-page__intro">
        {t('dynasties.intro')} <Link to="/punti">{t('dynasties.how')}</Link>
      </p>

      <section className="dy-section" aria-labelledby="dy-week">
        <h2 id="dy-week">{t('challenges.title')}</h2>
        <p className="muted small">
          {t('challenges.until', { date: date(addDays(weekStart(data.day), 6)) })}
        </p>
        {challenges.map((c) => (
          <ChallengeRow key={c.id} challenge={c} />
        ))}
      </section>

      <section className="dy-section" aria-labelledby="dy-collection">
        <h2 id="dy-collection">{t('dynasties.collection')}</h2>
        <dl className="dy-best">
          <div>
            <dt>{t('dynasties.collected')}</dt>
            <dd data-testid="dynasty-collected">
              {collected}/{DYNASTIES.length}
            </dd>
          </div>
          <div>
            <dt>{t('dynasties.best')}</dt>
            <dd data-testid="dynasty-best">
              {best ? best.points : '—'}
              {best && (
                <small>
                  <span lang="zh-CN">{climb(best.points, best.goal).current.char}</span>{' '}
                  {climb(best.points, best.goal).current.pinyin}, {date(best.id)}
                </small>
              )}
            </dd>
          </div>
        </dl>
        <DynastyLadder
          points={data.total}
          goal={data.goal}
          collection={collection}
          onOpen={(id: DynastyId) => setParams({ [SHEET]: id })}
        />
      </section>

      <section className="dy-section" aria-labelledby="dy-miles">
        <h2 id="dy-miles">{t('milestones.title')}</h2>
        <p>
          {t('milestones.now', { count: data.consolidated })}{' '}
          {miles.next !== null &&
            t('milestones.missing', { count: miles.missing, next: miles.next })}
        </p>
        <ul className="dy-miles" data-testid="milestones">
          {miles.next !== null && (
            <li className="dy-mile">
              <strong>{miles.next}</strong>
              {t('milestones.nextLabel')}
            </li>
          )}
          {[...miles.reached].reverse().map((m) => (
            <li key={m} className="dy-mile dy-mile--done">
              <strong>{m}</strong>
              {t('milestones.word')}
            </li>
          ))}
        </ul>
        <p className="muted small">{t('milestones.hint')}</p>
      </section>

      {open && (
        <DynastySheet
          key={open.id}
          dynasty={open}
          unlocked={collection[open.id] > 0}
          goal={data.goal}
          times={collection[open.id]}
          onClose={() => setParams({}, { replace: true })}
        />
      )}
    </>
  );
}

const MAX_TICKS = 10;

function ChallengeRow({ challenge: c }: { challenge: Challenge }) {
  const { t } = useTranslation();
  const mascot = useMascotOn();
  const ticks = Math.min(MAX_TICKS, c.target);
  const on = c.done ? ticks : Math.floor((c.value / c.target) * ticks);
  return (
    <div
      className={`dy-challenge${c.done ? ' dy-challenge--done' : ''}`}
      data-testid="challenge"
    >
      <div className="dy-challenge__row">
        <strong>{t(`challenges.${c.id}.title`, { count: c.target })}</strong>
        <span>
          {c.done && <small>{t('challenges.done')} </small>}
          {Math.min(c.value, c.target)}/{c.target}
          {mascot && (
            <>
              {' '}
              <Coins value={COINS.challenge} plus size={16} />
            </>
          )}
        </span>
      </div>
      <p>{t(`challenges.${c.id}.hint`)}</p>
      <div className="dy-ticks" aria-hidden="true">
        {Array.from({ length: ticks }, (_, i) => (
          <i key={i} data-on={i < on} />
        ))}
      </div>
    </div>
  );
}
