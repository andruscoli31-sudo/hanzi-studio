// Archivio → Grammatica: elenco delle schede delle strutture, con livello, stato di verifica e scadenza.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useRepoQuery } from '../../app/DataContext';
import { GRAMMAR_CARDS } from '../../core/grammarCards';
import { tr } from '../../core/grammar';
import { StateBadge } from './StateBadge';

export function GrammarListPage() {
  const { t, i18n } = useTranslation();
  const { data: states = [] } = useRepoQuery((r) => r.listGrammarStates(), []);
  const byId = new Map(states.map((s) => [s.structureId, s]));
  const cards = [...GRAMMAR_CARDS].sort((a, b) => a.level - b.level);

  return (
    <section>
      <div className="page-head">
        <h1>{t('grammar.title')}</h1>
        <div className="toolbar">
          <Link to="/allenamento/grammatica" className="button">
            {t('grammar.practiceAll')}
          </Link>
          <Link to="/archivio" className="button button--secondary">
            {t('grammar.backToArchive')}
          </Link>
        </div>
      </div>
      <p>{t('grammar.intro')}</p>
      <ul className="plain-list grammar-list">
        {cards.map((c) => (
          <li key={c.id} className="card" data-testid="grammar-item">
            <Link to={`/archivio/grammatica/${c.id}`} className="grammar-list__title">
              {tr(c.title, i18n.language)}
            </Link>
            <div className="muted">
              <span lang="zh">{c.pattern}</span> ·{' '}
              <span lang="zh-Latn-pinyin">{c.patternPinyin}</span>
            </div>
            <div className="grammar-list__badges">
              <span className="badge">{t('grammar.level', { level: c.level })}</span>
              {c.status === 'toVerify' && (
                <span className="badge badge--warning">{t('grammar.toVerify')}</span>
              )}
              <StateBadge state={byId.get(c.id)} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
