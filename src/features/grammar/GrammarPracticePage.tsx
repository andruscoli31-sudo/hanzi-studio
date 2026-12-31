// Esercizi di una struttura in sequenza: riconoscimento, riordino, traduzione, produzione libera, poi il voto.
import { TappableZh } from '../../app/TappableZh';
import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useData, useRepoQuery } from '../../app/DataContext';
import { Pinyin } from '../../app/Pinyin';
import { splitTitle } from '../../core/grammarView';
import { ErrorTag } from './ErrorTags';
import { useGrammarCards } from '../../app/useCatalog';
import { CatalogStatus } from '../../app/CatalogStatus';
import {
  checkProduction,
  checkRecognition,
  checkReorder,
  checkTranslation,
  forcedRating,
  GRAMMAR_ERROR_CATEGORIES,
  GRAMMAR_STEPS,
  grammarQueue,
  outcomeOf,
  shuffledSegments,
  tr,
} from '../../core/grammar';
import type {
  GrammarCard,
  GrammarErrorCategory,
  GrammarStepResult,
  TranslationVerdict,
} from '../../core/grammar';
import type { Rating } from '../../core/model';
import type { CatalogGrammar } from '../../core/catalogo';

export function GrammarPracticePage() {
  const { id = '' } = useParams();
  const catalog = useGrammarCards();
  const card = catalog.data?.find((c) => c.id === id);
  const { t } = useTranslation();
  if (!catalog.data) return <CatalogStatus query={catalog} />;
  if (!card) return <p role="alert">{t('grammar.notFound')}</p>;
  // La chiave azzera la sequenza quando si passa alla struttura successiva.
  return <Practice key={card.id} card={card} cards={catalog.data} />;
}

function Practice({ card, cards }: { card: GrammarCard; cards: CatalogGrammar[] }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { repo } = useData();
  const navigate = useNavigate();
  /** Aperta da un obiettivo del giorno: alla fine si torna in Home. */
  const fromGoal = useSearchParams()[0].get('obiettivo') === '1';
  const { data: states = [] } = useRepoQuery((r) => r.listGrammarStates(), []);
  const { data: choices = {} } = useRepoQuery((r) => r.grammarChoices(), []);
  const reps = states.find((s) => s.structureId === card.id)?.reps ?? 0;
  const [results, setResults] = useState<GrammarStepResult[]>([]);
  const [pending, setPending] = useState<GrammarStepResult | null>(null);
  const [saved, setSaved] = useState<Rating | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [started] = useState(() => Date.now());
  const stepIndex = results.length;
  const step = GRAMMAR_STEPS[stepIndex];
  const outcome = useMemo(() => outcomeOf(results), [results]);

  const next = () => {
    if (!pending) return;
    setResults((r) => [...r, pending]);
    setPending(null);
  };

  const save = async (rating: Rating) => {
    setError(null);
    try {
      await repo.recordGrammarReview({
        structureId: card.id,
        rating,
        responseMs: Date.now() - started,
        outcome,
      });
      setSaved(rating);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const goNext = () => {
    const queue = grammarQueue(cards, states, new Date(), choices).filter(
      (c) => c.id !== card.id,
    );
    navigate(
      queue.length ? `/allenamento/grammatica/${queue[0].id}` : '/allenamento/grammatica',
    );
  };

  return (
    <section className="grammar-practice" data-step={step ?? 'done'}>
      <Link to={`/archivio/grammatica/${card.id}`} className="back-link">
        {t('grammar.openCard')}
      </Link>
      <h1 className="grammar-practice__title">
        <span className="grammar-head__zh">{splitTitle(tr(card.title, lang)).head}</span>
        {splitTitle(tr(card.title, lang)).gloss && (
          <>
            <span className="sr-only">: </span>
            <span className="grammar-head__gloss">
              {splitTitle(tr(card.title, lang)).gloss}
            </span>
          </>
        )}
      </h1>
      <ol className="grammar-steps" aria-label={t('grammar.stepsLabel')}>
        {GRAMMAR_STEPS.map((s, i) => (
          <li
            key={s}
            aria-current={i === stepIndex ? 'step' : undefined}
            data-done={i < stepIndex}
          >
            {t(`grammar.steps.${s}`)}
          </li>
        ))}
      </ol>

      {step === 'recognition' && (
        <Recognition card={card} reps={reps} pending={pending} onAnswer={setPending} />
      )}
      {step === 'reorder' && (
        <Reorder card={card} reps={reps} pending={pending} onAnswer={setPending} />
      )}
      {step === 'translation' && (
        <Translation card={card} pending={pending} onAnswer={setPending} />
      )}
      {step === 'production' && (
        <Production card={card} pending={pending} onAnswer={setPending} />
      )}

      {pending && (
        <div className="card" data-testid="step-result" data-correct={pending.correct}>
          <p role="status">
            {pending.correct ? t('grammar.correct') : t('grammar.wrong')}
            {pending.category && (
              <>
                <span className="sr-only"> — </span>{' '}
                <ErrorTag category={pending.category} />
              </>
            )}
          </p>
          <button type="button" className="button" onClick={next}>
            {t('grammar.next')}
          </button>
        </div>
      )}

      {!step && (
        <div className="card" data-testid="grammar-summary">
          <h2>{t('grammar.summary')}</h2>
          <ul className="plain-list">
            {results.map((r) => (
              <li key={r.step}>
                <span aria-hidden="true">{r.correct ? '✓' : '✗'}</span>
                <span className="sr-only">
                  {r.correct ? t('grammar.correct') : t('grammar.wrong')}{' '}
                </span>
                {t(`grammar.steps.${r.step}`)}
                {r.category && (
                  <>
                    <span className="sr-only"> — </span>{' '}
                    <ErrorTag category={r.category} />
                  </>
                )}
              </li>
            ))}
          </ul>
          {saved === null ? (
            <RatingButtons forced={forcedRating(outcome)} onRate={save} />
          ) : (
            <>
              <p role="status">
                {t('grammar.saved', { rating: t(`study.rating.${saved}`) })}
              </p>
              <div className="toolbar">
                {fromGoal && (
                  <Link className="button" to="/">
                    {t('goals.home')}
                  </Link>
                )}
                <button
                  type="button"
                  className={fromGoal ? 'button button--secondary' : 'button'}
                  onClick={goNext}
                >
                  {t('grammar.nextStructure')}
                </button>
              </div>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      )}
    </section>
  );
}

function RatingButtons({
  forced,
  onRate,
}: {
  forced: Rating | null;
  onRate: (r: Rating) => void;
}) {
  const { t } = useTranslation();
  if (forced)
    return (
      <>
        <p>{t('grammar.forcedAgain')}</p>
        <button type="button" className="button" onClick={() => onRate(forced)}>
          {t('grammar.record')}
        </button>
      </>
    );
  return (
    <div className="toolbar rating" role="group" aria-label={t('study.rating.label')}>
      {([1, 2, 3, 4] as Rating[]).map((r) => (
        <button
          key={r}
          type="button"
          className={`button rating__button rating__button--${r}`}
          onClick={() => onRate(r)}
        >
          {t(`study.rating.${r}`)}
        </button>
      ))}
    </div>
  );
}

interface StepProps {
  card: GrammarCard;
  pending: GrammarStepResult | null;
  onAnswer: (r: GrammarStepResult) => void;
}

function Recognition({ card, reps, pending, onAnswer }: StepProps & { reps: number }) {
  const { t } = useTranslation();
  const opts = card.recognition.options;
  // L'ordine delle opzioni ruota a ogni ripasso, così la risposta giusta non è sempre nello stesso posto.
  const order = opts.map((_, i) => (i + reps + 1) % opts.length);
  const [chosen, setChosen] = useState<number | null>(null);
  return (
    <fieldset className="card">
      <legend>{t('grammar.prompt.recognition')}</legend>
      <ul className="plain-list">
        {order.map((i) => (
          <li key={i}>
            <button
              type="button"
              className="button button--secondary grammar-option"
              disabled={!!pending}
              aria-pressed={chosen === i}
              data-correct={pending ? opts[i].correct : undefined}
              onClick={() => {
                setChosen(i);
                onAnswer(checkRecognition(card, i));
              }}
            >
              <span lang="zh">{opts[i].zh}</span>
              {pending && <Pinyin text={opts[i].pinyin} />}
            </button>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

function Reorder({ card, reps, pending, onAnswer }: StepProps & { reps: number }) {
  const { t } = useTranslation();
  const pool = useMemo(
    () => shuffledSegments(card.reorder.segments, reps + 1).map((s, i) => ({ s, i })),
    [card, reps],
  );
  const [picked, setPicked] = useState<number[]>([]);
  const left = pool.filter((p) => !picked.includes(p.i));
  return (
    <div className="card">
      <p>{t('grammar.prompt.reorder')}</p>
      <p className="reorder-line" data-testid="reorder-answer" lang="zh">
        {picked.map((i) => (
          <button
            key={i}
            type="button"
            className="chip"
            disabled={!!pending}
            onClick={() => setPicked(picked.filter((x) => x !== i))}
          >
            {pool.find((p) => p.i === i)!.s}
          </button>
        ))}
      </p>
      <div className="toolbar" lang="zh" aria-label={t('grammar.segments')}>
        {left.map((p) => (
          <button
            key={p.i}
            type="button"
            className="chip"
            disabled={!!pending}
            onClick={() => setPicked([...picked, p.i])}
          >
            {p.s}
          </button>
        ))}
      </div>
      {!pending && (
        <div className="toolbar">
          <button
            type="button"
            className="button button--secondary"
            onClick={() => setPicked([])}
          >
            {t('grammar.reset')}
          </button>
          <button
            type="button"
            className="button"
            disabled={left.length > 0}
            onClick={() =>
              onAnswer(
                checkReorder(
                  card,
                  picked.map((i) => pool.find((p) => p.i === i)!.s),
                ),
              )
            }
          >
            {t('grammar.check')}
          </button>
        </div>
      )}
      {pending && (
        <p>
          <span lang="zh">{card.reorder.answers[0]}</span>{' '}
          <Pinyin text={card.reorder.pinyin} />
        </p>
      )}
    </div>
  );
}

function Translation({ card, pending, onAnswer }: StepProps) {
  const { t, i18n } = useTranslation();
  const [text, setText] = useState('');
  const [verdict, setVerdict] = useState<TranslationVerdict | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const finish = (
    correct: boolean,
    category?: GrammarErrorCategory,
    selfAccepted?: boolean,
  ) =>
    onAnswer({
      step: 'translation',
      answer: text,
      correct,
      ...(category ? { category } : {}),
      ...(selfAccepted !== undefined ? { selfAccepted } : {}),
    });
  const check = () => {
    const v = checkTranslation(card, text);
    setVerdict(v);
    if (v.kind === 'correct') finish(true);
    else if (v.kind === 'wrong') finish(false, v.category);
  };
  return (
    <div className="card">
      <p>
        {t('grammar.prompt.translation')}{' '}
        <strong>{tr(card.translation.source, i18n.language)}</strong>
      </p>
      <label className="field">
        <span className="field__label">{t('grammar.yourTranslation')}</span>
        <input
          ref={input}
          className="input"
          lang="zh"
          value={text}
          disabled={!!verdict}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && text.trim()) check();
          }}
        />
      </label>
      {!verdict && (
        <button type="button" className="button" disabled={!text.trim()} onClick={check}>
          {t('grammar.check')}
        </button>
      )}
      {verdict && (
        <p>
          {t('grammar.expected')} <span lang="zh">{card.translation.answers[0]}</span>{' '}
          <Pinyin text={card.translation.pinyin} />
        </p>
      )}
      {verdict?.kind === 'wrong' && verdict.missing.length > 0 && (
        <p>{t('grammar.missing', { words: verdict.missing.join(', ') })}</p>
      )}
      {verdict?.kind === 'check' && !pending && (
        <div className="card" data-testid="translation-check">
          <p>{t('grammar.toCheck')}</p>
          <button
            type="button"
            className="button"
            onClick={() => finish(true, undefined, true)}
          >
            {t('grammar.selfRight')}
          </button>
          <p>{t('grammar.selfWrong')}</p>
          <div className="toolbar">
            {GRAMMAR_ERROR_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                className="button button--secondary"
                onClick={() => finish(false, c, false)}
              >
                {t(`grammar.errors.${c}`)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Production({ card, pending, onAnswer }: StepProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [text, setText] = useState('');
  const [missing, setMissing] = useState<string[] | null>(null);
  const [ticks, setTicks] = useState<boolean[]>(() =>
    card.production.checklist.map(() => false),
  );
  const checked = missing !== null;
  return (
    <div className="card">
      <p>{tr(card.production.prompt, lang)}</p>
      <label className="field">
        <span className="field__label">{t('grammar.yourSentence')}</span>
        <textarea
          className="input"
          lang="zh"
          rows={3}
          value={text}
          disabled={checked}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      {!checked && (
        <button
          type="button"
          className="button"
          disabled={!text.trim()}
          onClick={() => {
            const r = checkProduction(card, text);
            setMissing(r.missing);
            if (!r.ok)
              onAnswer({
                step: 'production',
                answer: text,
                correct: false,
                category: card.errorCategory,
                missing: r.missing,
              });
          }}
        >
          {t('grammar.check')}
        </button>
      )}
      {checked && missing.length > 0 && (
        <p>{t('grammar.missing', { words: missing.join(', ') })}</p>
      )}
      {checked && missing.length === 0 && !pending && (
        <fieldset data-testid="self-check">
          <legend>{t('grammar.selfCheck')}</legend>
          {card.production.checklist.map((c, i) => (
            <label key={i} className="checkbox-row">
              <input
                type="checkbox"
                checked={ticks[i]}
                onChange={(e) =>
                  setTicks(ticks.map((v, j) => (j === i ? e.target.checked : v)))
                }
              />{' '}
              {tr(c, lang)}
            </label>
          ))}
          <p className="muted">{t('grammar.selfCheckHint')}</p>
          <button
            type="button"
            className="button"
            onClick={() => {
              const ok = ticks.every(Boolean);
              onAnswer({
                step: 'production',
                answer: text,
                correct: ok,
                missing: [],
                checklist: ticks,
                ...(ok ? {} : { category: card.errorCategory }),
              });
            }}
          >
            {t('grammar.confirm')}
          </button>
        </fieldset>
      )}
      {checked && (
        <div>
          <p className="muted">{t('grammar.modelAnswers')}</p>
          <ul className="plain-list">
            {card.examples.map((e) => (
              <li key={e.zh}>
                <span lang="zh">
                  <TappableZh text={e.zh} translation={tr(e.tr, i18n.language)} />
                </span>{' '}
                <Pinyin text={e.pinyin} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
