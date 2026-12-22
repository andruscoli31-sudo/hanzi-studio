// Scheda di una struttura grammaticale: spiegazione, condizioni, registro, esempi, interferenze, lemmi e cronologia.
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Dumbbell } from 'lucide-react';
import { useData, useRepoQuery } from '../../app/DataContext';
import { ZhNote } from '../../app/ZhNote';
import { useGrammarCards } from '../../app/useCatalog';
import { CatalogStatus } from '../../app/CatalogStatus';
import { isGrammarActive, tr } from '../../core/grammar';
import { diffSentences, markWords, splitTitle } from '../../core/grammarView';
import type { DiffSegment } from '../../core/grammarView';
import { StateBadge } from './StateBadge';
import { PatternFormula } from './PatternFormula';
import { ErrorTags } from './ErrorTags';
import { SECTION_NUMBERS, SECTION_ZH } from './grammarZh';

type SectionKey = keyof typeof SECTION_ZH;

/** Frase cinese con alcuni tratti segnati (parole della struttura, o parti che cambiano). */
function Marked({ segments, className }: { segments: DiffSegment[]; className: string }) {
  return (
    <>
      {segments.map((s, i) =>
        s.changed ? (
          <mark key={i} className={className}>
            {s.text}
          </mark>
        ) : (
          s.text
        ),
      )}
    </>
  );
}

function Section({
  id,
  index,
  title,
  children,
}: {
  id: SectionKey;
  index: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="grammar-section" aria-labelledby={`grammar-${id}`}>
      <h2 id={`grammar-${id}`} data-n={SECTION_NUMBERS[index]}>
        {title} <ZhNote text={SECTION_ZH[id]} />
      </h2>
      {children}
    </section>
  );
}

export function GrammarCardPage() {
  const { id = '' } = useParams();
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const catalog = useGrammarCards();
  const card = catalog.data?.find((c) => c.id === id);
  const { data: lemmas = [] } = useRepoQuery(
    (r) => (card ? r.findLemmasInText(card.words.join(' ')) : Promise.resolve([])),
    [card],
  );
  const { data: states = [] } = useRepoQuery((r) => r.listGrammarStates(), []);
  const { data: history = [] } = useRepoQuery((r) => r.listGrammarReviews(id), [id]);

  const { repo } = useData();
  const { data: choices } = useRepoQuery((r) => r.grammarChoices(), []);

  if (!catalog.data) return <CatalogStatus query={catalog} />;
  if (!card) return <p role="alert">{t('grammar.notFound')}</p>;
  const started = states.some((s) => s.structureId === card.id);
  const active = choices && isGrammarActive(card.id, choices);
  const linked = new Map(lemmas.map((l) => [l.simplified, l]));
  const { head, gloss } = splitTitle(tr(card.title, lang));
  const sections: SectionKey[] = [
    'explanation',
    'conditions',
    'register',
    'examples',
    'contrastive',
    'interference',
    'lemmas',
    'history',
  ];
  const n = (key: SectionKey) => sections.indexOf(key);

  return (
    <article className="grammar-card">
      <Link to="/archivio/grammatica" className="back-link">
        {t('grammar.backToList')}
      </Link>

      <header className="grammar-head">
        <p className="grammar-head__kicker">
          {t('grammar.kicker')} · {t('grammar.level', { level: card.level })} ·{' '}
          <StateBadge state={states.find((s) => s.structureId === card.id)} />
        </p>
        <h1>
          <span className="grammar-head__zh">{head}</span>
          {gloss && (
            <>
              <span className="sr-only">: </span>
              <span className="grammar-head__gloss">{gloss}</span>
            </>
          )}
        </h1>
        <PatternFormula pattern={card.pattern} patternPinyin={card.patternPinyin} />
      </header>

      <div
        className={`grammar-source grammar-source--${card.status}`}
        data-testid="grammar-source"
      >
        <span className="seal grammar-source__seal" aria-hidden="true" lang="zh-CN">
          {card.status === 'toVerify' ? '待核' : '已核'}
        </span>
        <div>
          <p className="grammar-source__status">
            {card.status === 'toVerify' ? t('grammar.toVerify') : t('grammar.verified')}
          </p>
          <p className="grammar-source__text">
            {card.status === 'toVerify' && <>{t('grammar.writtenBy')} </>}
            {card.reference
              ? t('grammar.reference', { ref: card.reference })
              : t('grammar.noReference')}
          </p>
        </div>
      </div>

      <Link
        to={`/allenamento/grammatica/${card.id}`}
        className="button grammar-card__practice"
      >
        <Dumbbell aria-hidden="true" size={18} /> {t('grammar.practice')}
      </Link>
      {choices && !started && !card.retired && (
        <div className="grammar-card__study">
          <p className="muted small">
            {t(active ? 'grammar.study.onHint' : 'grammar.study.offHint')}
          </p>
          <button
            type="button"
            className="button button--secondary"
            onClick={() => void repo.setGrammarActive([card.id], !active)}
          >
            {t(active ? 'grammar.study.remove' : 'grammar.study.add')}
          </button>
        </div>
      )}

      <Section
        id="explanation"
        index={n('explanation')}
        title={t('grammar.sections.explanation')}
      >
        <p className="grammar-card__lead">{tr(card.explanation, lang)}</p>
      </Section>

      <Section
        id="conditions"
        index={n('conditions')}
        title={t('grammar.sections.conditions')}
      >
        <ul className="grammar-conditions">
          {card.conditions.map((c, i) => (
            <li key={i}>{tr(c, lang)}</li>
          ))}
        </ul>
      </Section>

      <Section id="register" index={n('register')} title={t('grammar.sections.register')}>
        <p>{tr(card.register, lang)}</p>
      </Section>

      <Section id="examples" index={n('examples')} title={t('grammar.sections.examples')}>
        <ul className="plain-list">
          {card.examples.map((e) => (
            <li key={e.zh} className="grammar-example">
              <span lang="zh" className="grammar-example__zh">
                <Marked segments={markWords(e.zh, card.words)} className="grammar-mark" />
              </span>
              <span className="pinyin grammar-example__py" lang="zh-Latn-pinyin">
                {e.pinyin}
              </span>
              <span className="grammar-example__tr">{tr(e.tr, lang)}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        id="contrastive"
        index={n('contrastive')}
        title={t('grammar.sections.contrastive')}
      >
        <ul className="plain-list">
          {card.contrastive.map((c) => {
            const d = diffSentences(c.wrong, c.right);
            return (
              <li key={c.wrong} className="grammar-pair">
                <div className="grammar-pair__row grammar-pair__row--wrong">
                  <span className="grammar-pair__mark" aria-hidden="true">
                    ✗
                  </span>
                  <span className="sr-only">{t('grammar.wrongSentence')}: </span>
                  <div>
                    <span lang="zh" className="grammar-pair__zh">
                      <Marked
                        segments={d.wrong}
                        className="grammar-diff grammar-diff--wrong"
                      />
                    </span>
                    <span className="pinyin grammar-pair__py" lang="zh-Latn-pinyin">
                      {c.wrongPinyin}
                    </span>
                  </div>
                </div>
                <div className="grammar-pair__row grammar-pair__row--right">
                  <span className="grammar-pair__mark" aria-hidden="true">
                    ✓
                  </span>
                  <span className="sr-only">{t('grammar.rightSentence')}: </span>
                  <div>
                    <span lang="zh" className="grammar-pair__zh">
                      <Marked
                        segments={d.right}
                        className="grammar-diff grammar-diff--right"
                      />
                    </span>
                    <span className="pinyin grammar-pair__py" lang="zh-Latn-pinyin">
                      {c.rightPinyin}
                    </span>
                  </div>
                </div>
                <p className="grammar-pair__note">{tr(c.note, lang)}</p>
              </li>
            );
          })}
        </ul>
      </Section>

      <Section
        id="interference"
        index={n('interference')}
        title={t('grammar.sections.interference')}
      >
        <blockquote className="grammar-interference">
          <p>{tr(card.interference, lang)}</p>
        </blockquote>
      </Section>

      <Section id="lemmas" index={n('lemmas')} title={t('grammar.sections.lemmas')}>
        <ul className="grammar-lemmas" data-testid="grammar-lemmas">
          {card.words.map((w) => {
            const l = linked.get(w);
            return (
              <li key={w}>
                {l ? (
                  <Link to={`/archivio/lemma/${l.id}`} className="grammar-lemma">
                    <span className="grammar-lemma__zh" lang="zh">
                      {w}
                    </span>
                    <span className="grammar-lemma__py">{l.pinyin}</span>
                  </Link>
                ) : (
                  <span className="grammar-lemma grammar-lemma--missing">
                    <span className="grammar-lemma__zh" lang="zh">
                      {w}
                    </span>
                    <span className="grammar-lemma__missing">
                      {t('grammar.notInArchive')}
                    </span>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </Section>

      <Section id="history" index={n('history')} title={t('grammar.sections.history')}>
        {history.length === 0 ? (
          <p className="muted">{t('grammar.noHistory')}</p>
        ) : (
          <ul className="grammar-history" data-testid="grammar-history">
            {history.map((h) => (
              <li key={h.id}>
                <span className="grammar-history__date">
                  {new Date(h.answeredAt).toLocaleString(lang, {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })}
                </span>
                <span
                  className={`grammar-history__rating grammar-history__rating--${h.rating}`}
                >
                  {t(`study.rating.${h.rating}`)}
                </span>
                <span className="grammar-history__errors">
                  {h.outcome.errors.length > 0 ? (
                    <>
                      <span className="sr-only"> · </span>
                      <ErrorTags errors={h.outcome.errors} />
                    </>
                  ) : (
                    <span className="muted small">{t('grammar.noErrors')}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </article>
  );
}
