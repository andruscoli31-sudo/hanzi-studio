// Allenamento → Grammatica: strutture da ripassare (scadute, poi mai studiate) e accesso a tutte le schede.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { useRepoQuery } from '../../app/DataContext';
import { useGrammarCards } from '../../app/useCatalog';
import { CatalogStatus } from '../../app/CatalogStatus';
import { grammarQueue, tr } from '../../core/grammar';
import { splitTitle } from '../../core/grammarView';

export function GrammarTrainPage() {
  const { t, i18n } = useTranslation();
  const { data: states } = useRepoQuery((r) => r.listGrammarStates(), []);
  const { data: choices } = useRepoQuery((r) => r.grammarChoices(), []);
  const catalog = useGrammarCards();
  if (!states || !choices || !catalog.data) return <CatalogStatus query={catalog} />;
  const queue = grammarQueue(catalog.data, states, new Date(), choices);
  const known = new Set(states.map((s) => s.structureId));
  const due = queue.filter((c) => known.has(c.id)).length;
  return (
    <section className="grammar-queue">
      <Link to="/allenamento" className="back-link">
        {t('train.backToTrain')}
      </Link>
      <h1>{t('grammar.trainTitle')}</h1>
      <p className="grammar-index__intro">{t('grammar.trainIntro')}</p>
      {queue.length === 0 ? (
        <p role="status" className="grammar-queue__empty">
          {t('grammar.nothingDue')}
        </p>
      ) : (
        <>
          <div className="grammar-queue__hero">
            <b aria-hidden="true">{queue.length}</b>
            <div>
              <span>{t('grammar.queue.inQueue', { count: queue.length })}</span>
              <em>{t('grammar.queue.split', { due, fresh: queue.length - due })}</em>
            </div>
          </div>
          <Link
            to={`/allenamento/grammatica/${queue[0].id}`}
            className="button grammar-queue__start"
          >
            <span>{t('grammar.start', { count: queue.length })}</span>
            <ArrowRight aria-hidden="true" size={18} />
          </Link>
          <ol className="plain-list grammar-rows" data-testid="grammar-queue">
            {queue.map((c, i) => {
              const { head, gloss } = splitTitle(tr(c.title, i18n.language));
              return (
                <li key={c.id} className="grammar-row">
                  <span className="grammar-row__no" aria-hidden="true">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <Link
                    to={`/allenamento/grammatica/${c.id}`}
                    className="grammar-row__link"
                  >
                    <span className="grammar-row__head">{head}</span>
                    {gloss && (
                      <>
                        <span className="sr-only">: </span>
                        <span className="grammar-row__gloss">{gloss}</span>
                      </>
                    )}
                  </Link>
                  <span
                    className={`grammar-row__flag${known.has(c.id) ? ' grammar-row__flag--due' : ''}`}
                  >
                    {known.has(c.id) ? t('grammar.state.due') : t('grammar.state.new')}
                  </span>
                </li>
              );
            })}
          </ol>
        </>
      )}
      <p>
        <Link to="/archivio/grammatica" className="grammar-queue__all">
          {t('grammar.allCards')}
        </Link>
      </p>
    </section>
  );
}
