// Scheda di una struttura grammaticale: spiegazione, condizioni, registro, esempi, interferenze, lemmi e cronologia.
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useRepoQuery } from '../../app/DataContext';
import { grammarCard } from '../../core/grammarCards';
import { tr } from '../../core/grammar';
import { StateBadge } from './StateBadge';

export function GrammarCardPage() {
  const { id = '' } = useParams();
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const card = grammarCard(id);
  const { data: lemmas = [] } = useRepoQuery(
    (r) => (card ? r.findLemmasInText(card.words.join(' ')) : Promise.resolve([])),
    [id],
  );
  const { data: states = [] } = useRepoQuery((r) => r.listGrammarStates(), []);
  const { data: history = [] } = useRepoQuery((r) => r.listGrammarReviews(id), [id]);

  if (!card) return <p role="alert">{t('grammar.notFound')}</p>;
  const linked = new Map(lemmas.map((l) => [l.simplified, l]));

  return (
    <article className="grammar-card">
      <p>
        <Link to="/archivio/grammatica">{t('grammar.backToList')}</Link>
      </p>
      <h1>{tr(card.title, lang)}</h1>
      <p className="grammar-pattern">
        <span lang="zh">{card.pattern}</span>{' '}
        <span className="pinyin" lang="zh-Latn-pinyin">
          {card.patternPinyin}
        </span>
      </p>
      <div className="grammar-list__badges">
        <span className="badge">{t('grammar.level', { level: card.level })}</span>
        <StateBadge state={states.find((s) => s.structureId === card.id)} />
      </div>
      <p className="card" data-testid="grammar-source">
        {card.status === 'toVerify' ? (
          <span className="badge badge--warning">{t('grammar.toVerify')}</span>
        ) : (
          <span className="badge">{t('grammar.verified')}</span>
        )}{' '}
        {card.reference
          ? t('grammar.reference', { ref: card.reference })
          : t('grammar.noReference')}
      </p>
      <Link to={`/allenamento/grammatica/${card.id}`} className="button">
        {t('grammar.practice')}
      </Link>

      <h2>{t('grammar.sections.explanation')}</h2>
      <p>{tr(card.explanation, lang)}</p>

      <h2>{t('grammar.sections.conditions')}</h2>
      <ul>
        {card.conditions.map((c, i) => (
          <li key={i}>{tr(c, lang)}</li>
        ))}
      </ul>

      <h2>{t('grammar.sections.register')}</h2>
      <p>{tr(card.register, lang)}</p>

      <h2>{t('grammar.sections.examples')}</h2>
      <ul className="plain-list">
        {card.examples.map((e) => (
          <li key={e.zh} className="grammar-example">
            <span lang="zh" className="hanzi-inline">
              {e.zh}
            </span>
            <span className="pinyin" lang="zh-Latn-pinyin">
              {e.pinyin}
            </span>
            <span className="muted">{tr(e.tr, lang)}</span>
          </li>
        ))}
      </ul>

      <h2>{t('grammar.sections.contrastive')}</h2>
      <ul className="plain-list">
        {card.contrastive.map((c) => (
          <li key={c.wrong} className="grammar-example">
            <span>
              ✗{' '}
              <s lang="zh" className="hanzi-inline">
                {c.wrong}
              </s>{' '}
              <span className="pinyin" lang="zh-Latn-pinyin">
                {c.wrongPinyin}
              </span>
            </span>
            <span>
              ✓{' '}
              <span lang="zh" className="hanzi-inline">
                {c.right}
              </span>{' '}
              <span className="pinyin" lang="zh-Latn-pinyin">
                {c.rightPinyin}
              </span>
            </span>
            <span className="muted">{tr(c.note, lang)}</span>
          </li>
        ))}
      </ul>

      <h2>{t('grammar.sections.interference')}</h2>
      <p>{tr(card.interference, lang)}</p>

      <h2>{t('grammar.sections.lemmas')}</h2>
      <ul className="plain-list" data-testid="grammar-lemmas">
        {card.words.map((w) => {
          const l = linked.get(w);
          return (
            <li key={w}>
              {l ? (
                <Link to={`/archivio/lemma/${l.id}`} lang="zh">
                  {w}
                </Link>
              ) : (
                <>
                  <span lang="zh">{w}</span>{' '}
                  <span className="muted">{t('grammar.notInArchive')}</span>
                </>
              )}
            </li>
          );
        })}
      </ul>

      <h2>{t('grammar.sections.history')}</h2>
      {history.length === 0 ? (
        <p className="muted">{t('grammar.noHistory')}</p>
      ) : (
        <ul className="plain-list" data-testid="grammar-history">
          {history.map((h) => (
            <li key={h.id}>
              {new Date(h.answeredAt).toLocaleString(lang)} —{' '}
              {t(`study.rating.${h.rating}`)}
              {h.outcome.errors.length > 0 && (
                <>
                  {' · '}
                  {h.outcome.errors.map((e) => t(`grammar.errors.${e}`)).join(', ')}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
