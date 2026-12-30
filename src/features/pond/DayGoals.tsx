// Home: i tre obiettivi del giorno. Un tocco apre l'esercizio già filtrato; completati, si barrano.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, ChevronRight } from 'lucide-react';
import { useData, useRepoQuery } from '../../app/DataContext';
import { useToday } from '../../app/useToday';
import { COINS } from '../../core/pond/coins';
import type { GoalStatus } from '../../core/pond/goals';
import { goalLabelKey, goalPath, goalSeal } from './planGoals';
import { Coins } from './Coins';

export function DayGoals({ coins }: { coins: boolean }) {
  const { t } = useTranslation();
  const services = useData();
  const navigate = useNavigate();
  const today = useToday();
  const { data } = useRepoQuery((r) => r.pond.goals(), [today]);
  const [opening, setOpening] = useState(false);
  if (!data) return null;
  const { goals } = data;
  const all = goals.every((g) => g.done);
  const open = async (status: GoalStatus) => {
    if (opening) return;
    setOpening(true);
    try {
      navigate(await goalPath(services, status));
    } finally {
      setOpening(false);
    }
  };
  return (
    <section className="goals" aria-labelledby="goals-title">
      <div className="goals__head">
        <h2 id="goals-title">{t('goals.title')}</h2>
        {coins && (
          <p className="goals__bonus" data-done={all}>
            {t(all ? 'goals.allDone' : 'goals.all')} <Coins value={COINS.allGoals} plus />
          </p>
        )}
      </div>
      <ul className="goals__list" data-testid="day-goals">
        {goals.map((status, i) => {
          const { goal, value, done } = status;
          return (
            <li key={i}>
              <button
                type="button"
                className="goals__row"
                data-done={done}
                data-kind={goal.kind === 'competency' ? goal.competency : goal.kind}
                onClick={() => void open(status)}
              >
                <span className="char-box goals__box" aria-hidden="true" lang="zh-CN">
                  {done ? <Check size={24} /> : goalSeal(goal)}
                </span>
                <span className="goals__text">
                  <span className="goals__name">
                    {t(goalLabelKey(goal), { count: goal.target })}
                  </span>
                  <span className="goals__track" aria-hidden="true">
                    <span style={{ width: `${(value / goal.target) * 100}%` }} />
                  </span>
                </span>
                <span className="goals__side">
                  <span className="goals__count">
                    {done ? (
                      <span className="visually-hidden">{t('goals.done')}</span>
                    ) : (
                      `${value} / ${goal.target}`
                    )}
                  </span>
                  {coins && <Coins value={COINS.goal} plus />}
                </span>
                <ChevronRight aria-hidden="true" size={18} className="goals__go" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
