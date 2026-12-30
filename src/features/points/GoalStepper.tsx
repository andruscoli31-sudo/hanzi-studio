// Obiettivo di punti del giorno, con due pulsanti grandi per abbassarlo o alzarlo.
import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react';
import { useData } from '../../app/DataContext';
import { MINUTES_PER_POINT, POINTS_GOAL } from '../../core/points';

export function GoalStepper({ goal, hint = true }: { goal: number; hint?: boolean }) {
  const { t } = useTranslation();
  const { repo } = useData();
  const change = (by: number) => void repo.setPointsGoal(goal + by);
  return (
    <div className="goal-step" role="group" aria-label={t('points.goal')}>
      <span className="goal-step__label">{t('points.goal')}</span>
      <button
        type="button"
        className="goal-step__button"
        aria-label={t('points.less')}
        disabled={goal <= POINTS_GOAL.min}
        onClick={() => change(-POINTS_GOAL.step)}
      >
        <Minus aria-hidden="true" />
      </button>
      <output className="goal-step__value" data-testid="points-goal">
        {goal}
      </output>
      <button
        type="button"
        className="goal-step__button"
        aria-label={t('points.more')}
        disabled={goal >= POINTS_GOAL.max}
        onClick={() => change(POINTS_GOAL.step)}
      >
        <Plus aria-hidden="true" />
      </button>
      {hint && (
        <small className="field__hint">
          {t('points.goalHint', {
            goal,
            minutes: Math.max(5, Math.round((goal * MINUTES_PER_POINT) / 5) * 5),
          })}
        </small>
      )}
    </div>
  );
}
