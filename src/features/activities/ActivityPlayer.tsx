// Attività guidata: lettura (o dialogo, o formula), una domanda per volta, chiusura. I dati e i salvataggi stanno fuori.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Check, Languages, Volume2, X } from 'lucide-react';
import type {
  ActivityAnswer,
  ActivityLine,
  ActivityProgress,
  ActivityQuestion,
  SelfGrade,
  TutorActivity,
} from '../../core/activities';
import { SELF_GRADES } from '../../core/activities';
import { TonedPinyin } from '../../app/Pinyin';
import { LineText } from './LineText';
import type { WordToken, WordTools } from './LineText';
import type { Place } from './place';

export interface OpenWord {
  token: WordToken;
  pinyin: string | null;
  line: ActivityLine;
  lineIndex: number;
}

interface Props {
  activity: TutorActivity;
  progress: ActivityProgress;
  tools: WordTools;
  /** Pinyin visibile all'inizio (preferenza generale dell'app). */
  pinyinDefault: boolean;
  /** Punto esatto in cui ci si era fermati. */
  place?: Place;
  onPlace?: (place: Place) => void;
  /** Voce sintetica del dispositivo; assente se non c'è una voce cinese. */
  speak?: (text: string) => void;
  onStep: (step: number, ms: number) => void;
  onAnswer: (answer: ActivityAnswer, step: number, ms: number) => void;
  onSelfGrade: (questionId: string, grade: SelfGrade) => void;
  /** «Più tardi oggi»: assente quando l'attività si apre dall'archivio. */
  onLater?: () => void;
  /** Ultimo passo: che cosa mostrare a fine attività. */
  closing: ReactNode;
  wordSheet: (word: OpenWord, close: () => void) => ReactNode;
}

export function ActivityPlayer({
  activity,
  progress,
  tools,
  pinyinDefault,
  place,
  onPlace,
  speak,
  onStep,
  onAnswer,
  onSelfGrade,
  onLater,
  closing,
  wordSheet,
}: Props) {
  const { t } = useTranslation();
  const [pinyin, setPinyin] = useState(pinyinDefault);
  const [translate, setTranslate] = useState(false);
  const [word, setWord] = useState<OpenWord | null>(null);
  const step = progress.step;
  const steps = 1 + activity.questions.length;
  const question = step >= 1 ? activity.questions[step - 1] : undefined;
  const finished = step >= steps;

  // Tempo attivo del passo: si ferma quando la pagina non è visibile.
  const clock = useActiveClock(step);
  const top = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    top.current?.focus();
    window.scrollTo(0, 0);
  }, [step]);

  usePlace(step === 0, place?.line, onPlace);

  const answers = useMemo(
    () => new Map(progress.answers.map((a) => [a.questionId, a])),
    [progress.answers],
  );
  const openWord =
    (line: ActivityLine, lineIndex: number) => (token: WordToken, py: string | null) =>
      setWord({ token, pinyin: py, line, lineIndex });

  const lineProps = (line: ActivityLine, i: number) => ({
    line,
    tools,
    showPinyin: pinyin,
    selected: word?.lineIndex === i ? word.token.start : null,
    onWord: openWord(line, i),
  });

  const body = (
    <ActivityBody
      activity={activity}
      translate={translate}
      lineProps={lineProps}
      speak={speak}
    />
  );

  return (
    <article className="act" data-testid="activity" data-kind={activity.kind}>
      <div className="act__top" ref={top} tabIndex={-1}>
        <div
          className="act__steps"
          role="img"
          aria-label={t('activities.step', {
            step: Math.min(step + 1, steps),
            total: steps,
          })}
        >
          {Array.from({ length: steps }, (_, i) => (
            <i key={i} data-state={i < step ? 'done' : i === step ? 'now' : 'next'} />
          ))}
        </div>
        {onLater && !finished && (
          <button type="button" className="act__later" onClick={onLater}>
            {t('activities.later')}
          </button>
        )}
      </div>

      {step === 0 && (
        <>
          <header className="act__head">
            <h1 lang="zh-CN">{activity.title.zh || activity.title.it}</h1>
            {pinyin && activity.title.pinyin && (
              <p className="act__title-py pinyin" lang="zh-Latn-pinyin">
                <TonedPinyin text={activity.title.pinyin} />
              </p>
            )}
            {activity.title.zh && <p className="act__title-it">{activity.title.it}</p>}
            {activity.intro && <p className="act__intro">{activity.intro}</p>}
          </header>
          {body}
          <p className="act__ai muted small">
            {t('activities.madeByAi', { ai: activity.ai || t('activities.anAi') })}
          </p>
        </>
      )}

      {question && (
        <Question
          key={question.id}
          index={step}
          total={activity.questions.length}
          question={question}
          saved={answers.get(question.id) ?? null}
          draft={place?.draft?.questionId === question.id ? place.draft : undefined}
          onDraft={(choice, reason) =>
            onPlace?.({ draft: { questionId: question.id, choice, reason } })
          }
          onAnswer={(a) => onAnswer({ ...a, ms: clock.read() }, step, clock.take())}
          onSelfGrade={(g) => onSelfGrade(question.id, g)}
          text={
            activity.lines.length || activity.formula ? (
              <details className="act__again">
                <summary>{t('activities.showText')}</summary>
                {body}
              </details>
            ) : null
          }
          onNext={() => onStep(step + 1, clock.take())}
          last={step === activity.questions.length}
        />
      )}

      {finished && closing}

      {step === 0 && (
        <div className="act__bar">
          <div className="act__tools" role="group" aria-label={t('activities.aids')}>
            <button
              type="button"
              aria-pressed={pinyin}
              onClick={() => setPinyin(!pinyin)}
            >
              <span aria-hidden="true" className="act__py">
                pīn
              </span>
              {t('activities.pinyin')}
            </button>
            <button
              type="button"
              aria-pressed={translate}
              onClick={() => setTranslate(!translate)}
            >
              <Languages aria-hidden="true" size={20} />
              {t('activities.translation')}
            </button>
            {speak && (
              <button
                type="button"
                onClick={() =>
                  speak(
                    [...activity.lines, ...(activity.formula?.examples ?? [])]
                      .map((l) => l.zh)
                      .join('\n'),
                  )
                }
              >
                <Volume2 aria-hidden="true" size={20} />
                {t('activities.voice')}
              </button>
            )}
          </div>
          <button
            type="button"
            className="button act__go"
            onClick={() => onStep(1, clock.take())}
          >
            {activity.questions.length
              ? t('activities.toQuestions')
              : t('activities.finish')}
            <ArrowRight aria-hidden="true" size={20} />
          </button>
        </div>
      )}

      {word && wordSheet(word, () => setWord(null))}
    </article>
  );
}

type LineProps = Parameters<typeof LineText>[0];

/** Il contenuto da leggere, secondo il tipo: capoversi, turni di dialogo, formula con esempi. */
function ActivityBody({
  activity,
  translate,
  lineProps,
  speak,
}: {
  activity: TutorActivity;
  translate: boolean;
  lineProps: (line: ActivityLine, i: number) => LineProps;
  speak?: (text: string) => void;
}) {
  const { t } = useTranslation();
  const { formula, lines, kind } = activity;
  const speakers = [...new Set(lines.map((l) => l.speaker ?? ''))];
  const listen = (text: string) =>
    speak && (
      <button
        type="button"
        className="act__listen"
        onClick={() => speak(text)}
        aria-label={t('activities.listenLine')}
      >
        <Volume2 aria-hidden="true" size={18} />
      </button>
    );
  return (
    <>
      {formula && (
        <section className="act-formula">
          <p className="act-formula__pattern" lang="zh-CN">
            {formula.pattern}
          </p>
          {formula.pinyin && (
            <p className="pinyin" lang="zh-Latn-pinyin">
              {formula.pinyin}
            </p>
          )}
          <p>{formula.explanation}</p>
          <ol className="act-rows">
            {formula.examples.map((l, i) => (
              <li key={i} data-line={1000 + i}>
                <LineText {...lineProps(l, 1000 + i)} />
                <span className="act-rows__it">{l.it}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      {kind === 'dialogue' ? (
        <ol className="act-talk">
          {lines.map((l, i) => (
            <li
              key={i}
              data-line={i}
              data-side={speakers.indexOf(l.speaker ?? '') % 2 ? 'b' : 'a'}
            >
              {l.speaker && l.speaker !== lines[i - 1]?.speaker && (
                <span className="act-talk__who" lang="zh-CN">
                  {l.speaker}
                </span>
              )}
              <div className="act-talk__bubble">
                <LineText {...lineProps(l, i)} />
                {translate && <span className="act-it">{l.it}</span>}
              </div>
              {listen(l.zh)}
            </li>
          ))}
        </ol>
      ) : (
        lines.length > 0 && (
          <div className={`act-text${translate ? ' act-text--translated' : ''}`}>
            {paragraphs(lines).map((p) => (
              <p key={p[0].i}>
                {p.map(({ line, i }) => (
                  <span key={i} className="act-sentence" data-line={i}>
                    <LineText {...lineProps(line, i)} />
                    {translate && <span className="act-it">{line.it}</span>}
                  </span>
                ))}
              </p>
            ))}
          </div>
        )
      )}
    </>
  );
}

function paragraphs(lines: readonly ActivityLine[]) {
  const out: { line: ActivityLine; i: number }[][] = [];
  lines.forEach((line, i) => {
    if (i === 0 || line.paragraph) out.push([]);
    out[out.length - 1].push({ line, i });
  });
  return out;
}

function Question({
  index,
  total,
  question,
  saved,
  draft,
  onDraft,
  onAnswer,
  onSelfGrade,
  onNext,
  text,
  last,
}: {
  index: number;
  total: number;
  question: ActivityQuestion;
  saved: ActivityAnswer | null;
  draft?: Place['draft'];
  onDraft: (choice: number | null, reason: string) => void;
  onAnswer: (a: Omit<ActivityAnswer, 'ms'>) => void;
  onSelfGrade: (g: SelfGrade) => void;
  onNext: () => void;
  text: ReactNode;
  last: boolean;
}) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<number | null>(
    saved?.choice ?? draft?.choice ?? null,
  );
  const [reason, setReason] = useState(saved?.reason ?? draft?.reason ?? '');
  const options =
    question.type === 'choice'
      ? question.options.map((o, i) => ({ value: i, text: o.text, pinyin: o.pinyin }))
      : [
          { value: 1, text: t('activities.true'), pinyin: undefined },
          { value: 0, text: t('activities.false'), pinyin: undefined },
        ];
  const right = question.type === 'choice' ? question.answer : question.answer ? 1 : 0;
  const answer = (choice: number) =>
    onAnswer({
      questionId: question.id,
      choice,
      correct: choice === right,
      ...(question.type === 'trueFalse' && reason.trim()
        ? { reason: reason.trim() }
        : {}),
      answeredAt: new Date().toISOString(),
    });
  const pick = (value: number) => {
    if (saved) return;
    setPicked(value);
    if (question.type === 'choice') answer(value);
    else onDraft(value, reason);
  };
  const isHan = (s: string) => /\p{Script=Han}/u.test(s);
  const needsGrade = question.type === 'trueFalse' && saved?.reason && !saved.selfGrade;

  return (
    <section className="act-q" data-testid="activity-question">
      <p className="act-q__n">{t('activities.question', { index, total })}</p>
      <h1>
        {question.zh && (
          <span className="act-q__zh" lang="zh-CN">
            {question.zh}
          </span>
        )}
        {question.zh && question.pinyin && saved && (
          <span className="act-q__py pinyin" lang="zh-Latn-pinyin">
            {question.pinyin}
          </span>
        )}
        {(!question.zh || saved) && <span className="act-q__it">{question.it}</span>}
      </h1>
      <div
        className={`act-q__options act-q__options--${question.type}`}
        role="group"
        aria-label={t('activities.options')}
      >
        {options.map((o) => {
          const state = !saved
            ? picked === o.value
              ? 'picked'
              : 'open'
            : o.value === right
              ? 'right'
              : saved.choice === o.value
                ? 'wrong'
                : 'other';
          return (
            <button
              key={o.value}
              type="button"
              data-state={state}
              aria-pressed={picked === o.value}
              disabled={!!saved}
              lang={isHan(o.text) ? 'zh-CN' : undefined}
              onClick={() => pick(o.value)}
            >
              <span>
                {o.text}
                {saved && o.pinyin && (
                  <small className="pinyin" lang="zh-Latn-pinyin">
                    {o.pinyin}
                  </small>
                )}
              </span>
              {state === 'right' && <Check aria-label={t('activities.right')} />}
              {state === 'wrong' && <X aria-label={t('activities.wrong')} />}
            </button>
          );
        })}
      </div>

      {question.type === 'trueFalse' && !saved && (
        <>
          <label className="act-q__why">
            <span>{t('activities.why')}</span>
            <textarea
              className="input"
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                onDraft(picked, e.target.value);
              }}
              placeholder={t('activities.whyPlaceholder')}
            />
          </label>
          <button
            type="button"
            className="button act__go"
            disabled={picked === null}
            onClick={() => picked !== null && answer(picked)}
          >
            {t('activities.compare')}
          </button>
        </>
      )}

      {saved && (
        <div className="act-q__result" role="status" data-correct={saved.correct}>
          <p className="act-q__verdict">
            {saved.correct ? t('activities.right') : t('activities.wrong')}
          </p>
          {question.type === 'trueFalse' && saved.reason && (
            <p>
              <b>{t('activities.yours')}</b> {saved.reason}
            </p>
          )}
          {question.type === 'trueFalse' && question.reason && (
            <p>
              <b>{t('activities.model')}</b> {question.reason}
            </p>
          )}
          {question.explanation && <p>{question.explanation}</p>}
          {question.type === 'trueFalse' && saved.reason && (
            <div className="act-q__grade">
              <p>{t('activities.gradeAsk')}</p>
              <div role="group" aria-label={t('activities.gradeAsk')}>
                {SELF_GRADES.map((g) => (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={saved.selfGrade === g}
                    onClick={() => onSelfGrade(g)}
                  >
                    {t(`activities.grade.${g}`)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {text}
      {saved && (
        <button
          type="button"
          className="button act__go"
          disabled={!!needsGrade}
          onClick={onNext}
        >
          {last ? t('activities.finish') : t('activities.next')}
          <ArrowRight aria-hidden="true" size={20} />
        </button>
      )}
    </section>
  );
}

/** Ricorda la prima frase visibile e, riaprendo, la riporta in cima. */
function usePlace(
  reading: boolean,
  line: number | undefined,
  onPlace?: Props['onPlace'],
) {
  const save = useRef(onPlace);
  useEffect(() => {
    save.current = onPlace;
  });
  const restored = useRef(false);
  useEffect(() => {
    if (!reading) return;
    const frame = requestAnimationFrame(() => {
      if (!restored.current && line)
        document.querySelector(`.act [data-line="${line}"]`)?.scrollIntoView();
      restored.current = true;
    });
    let timer = 0;
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const first = [
          ...document.querySelectorAll<HTMLElement>('.act [data-line]'),
        ].find((el) => el.getBoundingClientRect().bottom > TOP_PX);
        if (first) save.current?.({ line: Number(first.dataset.line) });
      }, 250);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
    };
  }, [reading, line]);
}

/** Altezza dell'intestazione, che copre le prime righe. */
const TOP_PX = 90;

/** Cronometro del passo: conta solo con la pagina visibile. `take` legge e riparte da zero. */
function useActiveClock(key: unknown) {
  const state = useRef({ sum: 0, since: 0 });
  useEffect(() => {
    const s = state.current;
    s.sum = 0;
    s.since = document.hidden ? 0 : performance.now();
    const change = () => {
      if (document.hidden) {
        if (s.since) s.sum += performance.now() - s.since;
        s.since = 0;
      } else if (!s.since) s.since = performance.now();
    };
    document.addEventListener('visibilitychange', change);
    return () => document.removeEventListener('visibilitychange', change);
  }, [key]);
  return useMemo(() => {
    const read = () => {
      const s = state.current;
      return Math.round(s.sum + (s.since ? performance.now() - s.since : 0));
    };
    return {
      read,
      take: () => {
        const ms = read();
        state.current.sum = 0;
        if (state.current.since) state.current.since = performance.now();
        return ms;
      },
    };
  }, []);
}
