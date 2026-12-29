// Fascia della Home: punti di oggi, dinastia raggiunta e quanto manca alla prossima.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { climb } from '../../core/dynasties';
import { DynastyEmblem, DynastyPattern } from './dynastyArt';

export function PointsStrip({
  points,
  goal,
  to,
}: {
  points: number;
  goal: number;
  to: string;
}) {
  const { t } = useTranslation();
  const c = climb(points, goal);
  return (
    <Link
      to={to}
      className={`dy dy--${c.current.id} home-points`}
      data-testid="home-points"
      data-points={points}
    >
      <span className="home-points__pattern">
        <DynastyPattern id={c.current.id} scale={0.8} />
      </span>
      <span className="home-points__char" lang="zh-CN">
        {c.current.char}
      </span>
      <span className="home-points__text">
        <strong>{points}</strong> {t('points.unit', { count: points })}
        <span className="dy-bar" aria-hidden="true">
          <i style={{ width: `${Math.round(c.fraction * 100)}%` }} />
        </span>
        <span className="home-points__next">
          {c.next
            ? t('dynasties.toNext', {
                count: c.missing,
                char: c.next.char,
                pinyin: c.next.pinyin,
              })
            : t('dynasties.top')}
        </span>
      </span>
      <DynastyEmblem id={c.current.id} />
    </Link>
  );
}
