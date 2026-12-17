// Allenamento → Grammatica: strutture da ripassare (scadute, poi mai studiate) e accesso a tutte le schede.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useRepoQuery } from '../../app/DataContext';
import { GRAMMAR_CARDS } from '../../core/grammarCards';
import { grammarQueue, tr } from '../../core/grammar';

export function GrammarTrainPage() {
  const { t, i18n } = useTranslation();
  const { data: states } = useRepoQuery((r) => r.listGrammarStates(), []);
  if (!states) return <p>{t('common.loading')}</p>;
  const queue = grammarQueue(GRAMMAR_CARDS, states, new Date());
  return (
    <section>
      <h1>{t('grammar.trainTitle')}</h1>
      <p>{t('grammar.trainIntro')}</p>
      {queue.length === 0 ? (
        <p role="status">{t('grammar.nothingDue')}</p>
      ) : (
        <>
          <Link to={`/allenamento/grammatica/${queue[0].id}`} className="button">
            {t('grammar.start', { count: queue.length })}
          </Link>
          <ul className="plain-list" data-testid="grammar-queue">
            {queue.map((c) => (
              <li key={c.id}>
                <Link to={`/allenamento/grammatica/${c.id}`}>
                  {tr(c.title, i18n.language)}
                </Link>{' '}
                <span className="muted">
                  {states.some((s) => s.structureId === c.id)
                    ? t('grammar.state.due')
                    : t('grammar.state.new')}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <p>
        <Link to="/archivio/grammatica">{t('grammar.allCards')}</Link>
      </p>
    </section>
  );
}
