// Allenamento → scrittura dei caratteri: si preparano parole, si copia il prompt per l'AI, si incolla la risposta, poi si scrive a mano.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useData, useRepoQuery } from '../../app/DataContext';
import { PageHeading } from '../../app/PageHeading';
import { copyText } from '../../app/clipboard';
import { DEFAULT_SEARCH } from '../../core/search';
import type { WritingOutcome } from '../../core/handwriting';
import {
  blankedSentence,
  buildWritingPrompt,
  parseWritingReply,
  sentencesAsText,
} from '../../core/writingExercise';
import type {
  ParsedReply,
  WritingSentence,
  WritingWord,
} from '../../core/writingExercise';
import { WritingArea } from '../study/WritingArea';

type Step =
  | { kind: 'prepare' }
  | { kind: 'paste'; words: WritingWord[]; level: string }
  | { kind: 'reviewed'; words: WritingWord[]; level: string; reply: ParsedReply }
  | {
      kind: 'exercise';
      sentences: WritingSentence[];
      index: number;
      results: boolean[];
      shown: boolean;
    }
  | { kind: 'done'; sentences: WritingSentence[]; results: boolean[] };

const COUNTS = [5, 10, 15] as const;

function shuffled<T>(items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function WritingTrainPage() {
  const { t } = useTranslation();
  const { repo } = useData();
  const { data: categories = [] } = useRepoQuery((r) => r.listCategories(), []);
  const [count, setCount] = useState<number>(10);
  const [level, setLevel] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [step, setStep] = useState<Step>({ kind: 'prepare' });
  const [raw, setRaw] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const prepare = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const found = await repo.search({
        ...DEFAULT_SEARCH,
        hskLevel: level ? (Number(level) as 1) : null,
        categoryId: categoryId || null,
      });
      if (found.length === 0) {
        setMessage(t('train.writing.noWords'));
        return;
      }
      const words = shuffled(found.map((i) => i.lemma))
        .slice(0, count)
        .map((l) => ({
          zh: l.simplified,
          pinyin: l.pinyin,
          meaning: l.meaningsIt[0] ?? '',
        }));
      setStep({ kind: 'paste', words, level: level || t('train.writing.anyLevel') });
      setRaw('');
    } finally {
      setBusy(false);
    }
  };

  const copyPrompt = async (words: WritingWord[], lvl: string) => {
    const ok = await copyText(buildWritingPrompt(words, lvl));
    setMessage(ok ? t('archive.copied') : t('archive.copyFailed'));
  };

  const check = () => {
    if (step.kind !== 'paste') return;
    const reply = parseWritingReply(raw, step.words);
    setStep({ kind: 'reviewed', words: step.words, level: step.level, reply });
    setMessage(null);
  };

  const saveText = async (items: WritingSentence[]) => {
    setBusy(true);
    try {
      const text = await repo.createText({
        title: t('train.writing.textTitle', { date: new Date().toLocaleDateString() }),
        body: sentencesAsText(items),
        source: t('train.writing.textSource'),
      });
      setMessage(t('train.writing.saved', { title: text.title }));
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const answer = (outcome: WritingOutcome) => {
    if (step.kind !== 'exercise') return;
    const results = [...step.results, outcome.correct];
    const last = step.index + 1 >= step.sentences.length;
    setStep(
      last
        ? { kind: 'done', sentences: step.sentences, results }
        : { ...step, index: step.index + 1, results, shown: false },
    );
  };

  return (
    <section className="writing-train">
      <PageHeading
        title={t('train.writing.title')}
        section="writing"
        back="/allenamento"
        backLabel={t('common.back')}
      />
      <p>{t('train.writing.intro')}</p>
      {message && (
        <p role="status" className="card">
          {message}
        </p>
      )}

      {step.kind === 'prepare' && (
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            void prepare();
          }}
        >
          <label className="field">
            <span className="field__label">{t('train.writing.count')}</span>
            <select
              className="input"
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
            >
              {COUNTS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field__label">{t('train.writing.level')}</span>
            <select
              className="input"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
            >
              <option value="">{t('train.writing.anyLevel')}</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <option key={n} value={n}>
                  HSK {n}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field__label">{t('train.category')}</span>
            <select
              className="input"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">{t('train.categoryNone')}</option>
              {categories.map(({ category }) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <div className="actions">
            <button type="submit" className="button" disabled={busy}>
              {t('train.writing.create')}
            </button>
          </div>
        </form>
      )}

      {step.kind === 'paste' && (
        <div className="card">
          <p>{t('train.writing.pasteHint', { count: step.words.length })}</p>
          <ol>
            {step.words.map((w) => (
              <li key={w.zh}>
                <span className="hanzi" lang="zh-Hans">
                  {w.zh}
                </span>{' '}
                <span className="muted small">{w.meaning}</span>
              </li>
            ))}
          </ol>
          <div className="actions">
            <button
              type="button"
              className="button button--secondary"
              onClick={() => void copyPrompt(step.words, step.level)}
            >
              {t('train.writing.copyPrompt')}
            </button>
          </div>
          <label className="field">
            <span className="field__label">{t('train.writing.paste')}</span>
            <textarea
              className="input hanzi"
              lang="zh-Hans"
              rows={10}
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
            />
          </label>
          <div className="actions">
            <button
              type="button"
              className="button"
              onClick={check}
              disabled={!raw.trim()}
            >
              {t('train.writing.check')}
            </button>
            <button
              type="button"
              className="button button--secondary"
              onClick={() => setStep({ kind: 'prepare' })}
            >
              {t('train.writing.cancel')}
            </button>
          </div>
        </div>
      )}

      {step.kind === 'reviewed' && (
        <div className="card">
          {step.reply.issues.length > 0 ? (
            <>
              <p role="alert">{t('train.writing.issues')}</p>
              <ul>
                {step.reply.issues.map((issue, i) => (
                  <li key={i}>{issue.detail}</li>
                ))}
              </ul>
              <p className="muted">{t('train.writing.noneApplied')}</p>
              <div className="actions">
                <button
                  type="button"
                  className="button"
                  onClick={() =>
                    setStep({ kind: 'paste', words: step.words, level: step.level })
                  }
                >
                  {t('train.writing.fixReply')}
                </button>
              </div>
            </>
          ) : (
            <>
              <ol>
                {step.reply.items.map((s) => (
                  <li key={s.id}>
                    <span className="hanzi" lang="zh-Hans">
                      {s.text}
                    </span>
                    <br />
                    <span className="muted small">{s.translation}</span>
                  </li>
                ))}
              </ol>
              <div className="actions">
                <button
                  type="button"
                  className="button button--secondary"
                  disabled={busy}
                  onClick={() => void saveText(step.reply.items)}
                >
                  {t('train.writing.save')}
                </button>
                <button
                  type="button"
                  className="button"
                  onClick={() =>
                    setStep({
                      kind: 'exercise',
                      sentences: step.reply.items,
                      index: 0,
                      results: [],
                      shown: false,
                    })
                  }
                >
                  {t('train.writing.start')}
                </button>
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={() => setStep({ kind: 'prepare' })}
                >
                  {t('train.writing.discard')}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {step.kind === 'exercise' && (
        <ExerciseView
          key={step.index}
          sentence={step.sentences[step.index]}
          position={`${step.index + 1} / ${step.sentences.length}`}
          pool={step.sentences.map((s) => s.word.zh)}
          onDone={answer}
        />
      )}

      {step.kind === 'done' && (
        <div className="card" data-testid="writing-summary">
          <h2>{t('train.writing.summary')}</h2>
          <p>
            {t('train.writing.score', {
              correct: step.results.filter(Boolean).length,
              total: step.results.length,
            })}
          </p>
          <ul>
            {step.sentences.map((s, i) => (
              <li key={s.id}>
                <span className="hanzi" lang="zh-Hans">
                  {s.word.zh}
                </span>{' '}
                <span className="pinyin" lang="zh-Latn-pinyin">
                  {s.word.pinyin}
                </span>{' '}
                <span>
                  {step.results[i] ? t('train.writing.right') : t('train.writing.wrong')}
                </span>
              </li>
            ))}
          </ul>
          <p className="muted small">{t('train.writing.noSrs')}</p>
          <div className="actions">
            <button
              type="button"
              className="button"
              onClick={() => setStep({ kind: 'prepare' })}
            >
              {t('train.writing.again')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function ExerciseView({
  sentence,
  position,
  pool,
  onDone,
}: {
  sentence: WritingSentence;
  position: string;
  pool: string[];
  onDone: (outcome: WritingOutcome) => void;
}) {
  const { t } = useTranslation();
  const [revealed, setRevealed] = useState(false);
  return (
    <div className="card">
      <p className="muted small">{position}</p>
      <p className="hanzi" lang="zh-Hans" data-testid="writing-blank">
        {blankedSentence(sentence)}
      </p>
      <p className="muted small">{sentence.translation}</p>
      {revealed && (
        <p className="pinyin" lang="zh-Latn-pinyin">
          {sentence.pinyin}
        </p>
      )}
      <WritingArea
        word={sentence.word.zh}
        wordPinyin={sentence.word.pinyin}
        poolChars={[...new Set(pool.join('').split(''))]}
        pinyinOf={new Map()}
        onDone={(o) => {
          setRevealed(true);
          onDone(o);
        }}
      />
      <p className="muted small">{t('train.writing.pinyinAfter')}</p>
    </div>
  );
}
