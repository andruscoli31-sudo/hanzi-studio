// Pagina dei punti: totale di oggi con la provenienza, obiettivo, ultimi giorni e quanto vale ogni cosa.
import { useTranslation } from 'react-i18next';
import { useData, useRepoQuery } from '../../app/DataContext';
import { useToday } from '../../app/useToday';
import { POINTS, sumPoints } from '../../core/points';
import { GoalStepper } from './GoalStepper';
import { PointsChart } from './PointsChart';
import { PointsPanel } from './PointsPanel';

/** Quanto vale ogni cosa, con le stesse costanti del calcolo. */
const RULES = [
  ['recognition', POINTS.base.recognition],
  ['recall', POINTS.base.recall],
  ['dictation', POINTS.base.dictation],
  ['writing', `${POINTS.base.writing}+`],
  ['production', POINTS.base.production],
  ['formula', `${POINTS.base.formula}+`],
  ['reading', `${POINTS.base.reading}+`],
  ['newWord', `+${POINTS.newWord}`],
  ['longWord', `+${POINTS.longWord}`],
  ['hardWord', `+${POINTS.hardWord}`],
  ['repeat', POINTS.repeats[0]],
] as const;

export function PointsPage() {
  const { t } = useTranslation();
  const { repo } = useData();
  const today = useToday();
  const { data } = useRepoQuery((r) => r.getPointsToday(), [today]);
  return (
    <section className="points-page">
      <h1>{t('points.title')}</h1>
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
      {data?.shown && (
        <>
          <PointsPanel
            points={data.total}
            goal={data.goal}
            rows={sumPoints(data.scored).rows.map((r) => ({
              ...r,
              label: t(`points.keys.${r.key}`),
            }))}
          />
          {data.dueAtStart !== null && data.dueAtStart >= POINTS.newWordMaxDue && (
            <p className="muted small">
              {t('points.newOff', { count: data.dueAtStart })}
            </p>
          )}
          <GoalStepper goal={data.goal} />
          <h2>{t('points.history')}</h2>
          <PointsChart />
          <h2>{t('points.how')}</h2>
          <p>{t('points.intro')}</p>
          <table className="points-table points-table--rules">
            <tbody>
              {RULES.map(([key, value]) => (
                <tr key={key}>
                  <th scope="row">{t(`points.rules.${key}`)}</th>
                  <td>{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
