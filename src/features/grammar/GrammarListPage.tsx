// Archivio → Grammatica: indice delle strutture per livello, con stato di ripasso e di verifica.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Dumbbell } from 'lucide-react';
import { useRepoQuery } from '../../app/DataContext';
import { ZhNote } from '../../app/ZhNote';
import { useGrammarCards } from '../../app/useCatalog';
import { CatalogStatus } from '../../app/CatalogStatus';
import { isGrammarActive, tr } from '../../core/grammar';
import { splitTitle } from '../../core/grammarView';
import { StateBadge } from './StateBadge';
import { LEVEL_ZH } from './grammarZh';

export function GrammarListPage() {
  const { t, i18n } = useTranslation();
  const { data: states = [] } = useRepoQuery((r) => r.listGrammarStates(), []);
  const { data: choices = {} } = useRepoQuery((r) => r.grammarChoices(), []);
  const catalog = useGrammarCards();
  if (!catalog.data) return <CatalogStatus query={catalog} />;
  const byId = new Map(states.map((s) => [s.structureId, s]));
  const now = new Date();
  const cards = catalog.data
    .filter((c) => !c.retired || byId.has(c.id))
    .sort((a, b) => a.level - b.level);
  const due = cards.filter((c) => {
    const s = byId.get(c.id);
    return s && new Date(s.due) <= now;
  }).length;
  const fresh = cards.filter(
    (c) => !byId.has(c.id) && isGrammarActive(c.id, choices),
  ).length;
  const toVerify = cards.filter((c) => c.status === 'toVerify').length;
  const levels = [...new Set(cards.map((c) => c.level))];
  let n = 0;

  return (
    <section className="grammar-index">
      <Link to="/archivio" className="back-link">
        {t('grammar.backToArchive')}
      </Link>
      <h1>{t('grammar.title')}</h1>
      <p className="grammar-index__intro">{t('grammar.intro')}</p>
      <dl className="grammar-index__sum">
        <div>
          <dd>{cards.length}</dd>
          <dt>{t('grammar.sum.total')}</dt>
        </div>
        <div>
          <dd>{due}</dd>
          <dt>{t('grammar.sum.due')}</dt>
        </div>
        <div>
          <dd>{fresh}</dd>
          <dt>{t('grammar.sum.new')}</dt>
        </div>
        {toVerify > 0 && (
          <div className="grammar-index__verify">
            <span className="seal" aria-hidden="true" lang="zh-CN">
              待核
            </span>
            <dt>{t('grammar.sum.toVerify', { count: toVerify })}</dt>
          </div>
        )}
      </dl>
      <Link to="/allenamento/grammatica" className="button grammar-index__cta">
        <Dumbbell aria-hidden="true" size={18} /> {t('grammar.practiceAll')}
      </Link>

      {levels.map((level) => (
        <section
          key={level}
          className="grammar-level"
          aria-label={t('grammar.levelGroup', { level })}
        >
          <h2>
            HSK {level} <ZhNote text={LEVEL_ZH[level - 1] ?? ''} />
          </h2>
          <ul className="plain-list grammar-rows">
            {cards
              .filter((c) => c.level === level)
              .map((c) => {
                const { head, gloss } = splitTitle(tr(c.title, i18n.language));
                n += 1;
                return (
                  <li key={c.id} className="grammar-row" data-testid="grammar-item">
                    <span className="grammar-row__no" aria-hidden="true">
                      {String(n).padStart(2, '0')}
                    </span>
                    <Link
                      to={`/archivio/grammatica/${c.id}`}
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
                    <span className="grammar-row__state">
                      {byId.has(c.id) || isGrammarActive(c.id, choices) ? (
                        <StateBadge state={byId.get(c.id)} />
                      ) : (
                        <span className="muted small">{t('grammar.study.off')}</span>
                      )}
                      {c.status === 'toVerify' && (
                        <span
                          className="grammar-row__verify"
                          lang="zh-CN"
                          title={t('grammar.toVerify')}
                        >
                          <span className="sr-only">{t('grammar.toVerify')}</span>
                          <span aria-hidden="true">待核</span>
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </section>
  );
}
