// Sessione di ripasso: coda, esercizio corrente, valutazione, annullamento, scorciatoie da tastiera e swipe.
import { meaningText } from '../../core/lemmaText';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SkipForward, Square, Undo2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { buildExercise, hashString, seededRandom } from '../../core/exercises';
import type { Exercise, ExerciseOption } from '../../core/exercises';
import { charPinyinMap } from '../../core/handwriting';
import type { WritingOutcome } from '../../core/handwriting';
import type { ProductionOutcome, ProductionVerdict } from '../../core/production';
import { classifyGesture } from '../../core/gesture';
import type { MediaAsset, Rating, ReviewRecord, StudySession } from '../../core/model';
import type { ListeningOutcome } from '../../core/listening';
import { wordAudio } from '../../core/audio';
import type { QueueItem, StudyData } from '../../core/studyQueue';
import type { StudySettings } from '../../core/studySettings';
import { errorMessage } from '../../core/errorMessage';
import type { ArchiveRepository } from '../../data/repository';
import { ExerciseCard } from './ExerciseCard';
import type { Phase } from './ExerciseCard';
import { RatingBar } from './RatingBar';
import { SessionSummary } from './SessionSummary';

interface Props {
  repo: ArchiveRepository;
  data: StudyData;
  settings: StudySettings;
  session: StudySession;
  initialQueue: QueueItem[];
  onRestart: () => void;
  /** Ripasso infinito (fase 6): risposte extra; lo stato cambia solo se l'impostazione lo prevede. */
  extra?: { updatesState: boolean } | null;
}

interface HistoryEntry {
  review: ReviewRecord | null;
  extraEventId: string | null;
  item: QueueItem;
  rating: Rating;
  responseMs: number;
  extra: boolean;
}

/** Tempo minimo tra due risposte da tastiera: evita che un tasto premuto due volte valuti subito la risposta. */
const KEY_LOCK_MS = 300;

const isTextTarget = (el: EventTarget | null) =>
  el instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
const isButtonTarget = (el: EventTarget | null) =>
  el instanceof HTMLElement && el.closest('button, a, summary') !== null;

export function StudyRunner({
  repo,
  data,
  settings,
  session,
  initialQueue,
  onRestart,
  extra = null,
}: Props) {
  const { t } = useTranslation();
  const [queue, setQueue] = useState<QueueItem[]>(initialQueue);
  const [done, setDone] = useState(false);
  const [reviewed, setReviewed] = useState<string[]>([]);
  const [stats, setStats] = useState({ seen: 0, correct: 0, ms: 0, extra: 0 });
  const [historyCount, setHistoryCount] = useState(0);
  /** Cambia a ogni modifica della coda, così la scheda e la fase si azzerano da sole. */
  const [presentation, setPresentation] = useState(0);
  const [loaded, setLoaded] = useState<{
    key: string;
    exercise: Exercise;
    wordAudio: MediaAsset | null;
  } | null>(null);
  const [phaseState, setPhaseState] = useState<{ key: string; phase: Phase } | null>(
    null,
  );
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [startedAt] = useState(() => Date.now());
  const [elapsedMs, setElapsedMs] = useState(0);

  const history = useRef<HistoryEntry[]>([]);
  const shownAt = useRef(0);
  const answerMs = useRef(0);
  const lockUntil = useRef(0);
  const cardRef = useRef<HTMLDivElement>(null);

  const head = queue[0];
  const key = head ? `${head.lemmaId}|${head.competency}|${presentation}` : '';
  const exercise = loaded && loaded.key === key ? loaded.exercise : null;
  const wordAudioAsset = loaded && loaded.key === key ? loaded.wordAudio : null;
  const phase = useMemo<Phase>(
    () =>
      phaseState && phaseState.key === key ? phaseState.phase : { kind: 'question' },
    [phaseState, key],
  );
  const lemmaById = useMemo(
    () => new Map(data.lemmas.map((l) => [l.id, l])),
    [data.lemmas],
  );
  // Scrittura: caratteri dell'archivio per i candidati (quelli della sessione per primi) e loro pinyin.
  const writingPool = useMemo(() => {
    const first = queue.map((q) => lemmaById.get(q.lemmaId)?.simplified ?? '');
    return [
      ...new Set([...first, ...data.lemmas.map((l) => l.simplified)].join('')),
    ].filter((c) => /\p{Script=Han}/u.test(c));
    // La lista si calcola una volta per sessione: non cambia a ogni risposta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.lemmas, lemmaById]);
  const pinyinOf = useMemo(() => charPinyinMap(data.lemmas), [data.lemmas]);
  // Ascolto (fase 7b): velocità e numero di ascolti della scheda corrente.
  const playback = useRef({ key: '', rate: 1, plays: 0 });

  // Costruisce l'esercizio della testa della coda (le frasi d'esempio si leggono solo per la lacuna).
  useEffect(() => {
    if (!head || done) return;
    let alive = true;
    void (async () => {
      const target = lemmaById.get(head.lemmaId);
      if (!target) return;
      const [examples, audio] = await Promise.all([
        head.competency === 'cloze' ||
        head.competency === 'production' ||
        head.competency === 'listening'
          ? repo.listExamples(target.id)
          : Promise.resolve([]),
        repo.listAudio(target.id),
      ]);
      const reps =
        data.states.find(
          (s) => s.lemmaId === target.id && s.competency === head.competency,
        )?.reps ?? 0;
      const built = buildExercise({
        competency: head.competency,
        lemma: target,
        pool: data.lemmas,
        examples,
        rng: seededRandom(hashString(`${session.id}|${key}`)),
        rotation: reps,
        audio,
      });
      if (!alive) return;
      shownAt.current = performance.now();
      playback.current = { key, rate: 1, plays: 0 };
      setLoaded({ key, exercise: built, wordAudio: wordAudio(audio) ?? null });
    })();
    return () => {
      alive = false;
    };
  }, [head, key, done, data, lemmaById, repo, session.id]);

  const setPhase = useCallback((p: Phase) => setPhaseState({ key, phase: p }), [key]);

  const finish = useCallback(async () => {
    setElapsedMs(Date.now() - startedAt);
    setDone(true);
    try {
      await repo.finishSession(session.id);
    } catch (e) {
      setMessage(t('study.errorSave', { message: errorMessage(e) }));
    }
  }, [repo, session.id, startedAt, t]);

  /** Registra la risposta nello stato SRS; restituisce false se la scrittura è fallita. */
  const commit = useCallback(
    async (
      item: QueueItem,
      rating: Rating,
      responseMs: number,
      writing?: WritingOutcome,
      production?: ProductionOutcome,
      listening?: ListeningOutcome,
    ): Promise<boolean> => {
      try {
        const input = {
          lemmaId: item.lemmaId,
          competency: item.competency,
          rating,
          responseMs,
          sessionId: session.id,
          ...(writing ? { writing } : {}),
          ...(production ? { production } : {}),
          ...(listening ? { listening } : {}),
        };
        const base = { item, rating, responseMs, extra: !!extra };
        // Decisione A: nel ripasso infinito, di default solo un evento extra (stato e scadenza invariati).
        if (extra && !extra.updatesState) {
          const { eventId } = await repo.recordExtraReview(input);
          history.current.push({ ...base, review: null, extraEventId: eventId });
        } else {
          const { review } = await repo.recordReview({ ...input, extra: !!extra });
          history.current.push({ ...base, review, extraEventId: null });
        }
        setHistoryCount(history.current.length);
        setReviewed(history.current.map((h) => h.item.lemmaId));
        setStats((s) => ({
          seen: s.seen + 1,
          correct: s.correct + (rating >= 2 ? 1 : 0),
          ms: s.ms + responseMs,
          extra: s.extra + (extra ? 1 : 0),
        }));
        return true;
      } catch (e) {
        setMessage(t('study.errorSave', { message: errorMessage(e) }));
        return false;
      }
    },
    [repo, session.id, t, extra],
  );

  /** Passa all'elemento successivo, o chiude la sessione se la coda è finita o il tempo è scaduto. */
  const advance = useCallback(() => {
    const timeUp = Date.now() - startedAt >= settings.sessionMinutes * 60_000;
    setMessage('');
    if (queue.length <= 1 || timeUp) {
      setQueue([]);
      void finish();
      return;
    }
    setQueue(queue.slice(1));
    setPresentation((p) => p + 1);
  }, [queue, settings.sessionMinutes, startedAt, finish]);

  const reveal = useCallback(() => {
    if (
      !exercise ||
      phase.kind !== 'question' ||
      exercise.competency === 'writing' ||
      exercise.competency === 'production' ||
      exercise.listening?.kind === 'dictation'
    )
      return;
    answerMs.current = performance.now() - shownAt.current;
    setPhase({ kind: 'revealed' });
  }, [exercise, phase.kind, setPhase]);

  /** Esito dell'ascolto a scelta per l'opzione scelta (fase 7b). */
  const chosenOutcome = useCallback(
    (optionId: string): ListeningOutcome | undefined => {
      const option = exercise?.options.find((o) => o.lemmaId === optionId);
      if (!exercise?.listening || !option) return undefined;
      return {
        kind: 'choice',
        target: 'word',
        answer: option.label,
        correct: option.correct,
        ...(option.correct ? {} : { errorKind: 'lexical' as const }),
        rate: playback.current.rate,
        plays: playback.current.plays,
      };
    },
    [exercise],
  );

  const rate = useCallback(
    async (rating: Rating) => {
      if (!head || busy) return;
      const canRate =
        phase.kind === 'revealed' ||
        (phase.kind === 'chosen' && phase.correct) ||
        (phase.kind === 'written' && phase.outcome.correct) ||
        (phase.kind === 'dictated' && phase.outcome.correct) ||
        (phase.kind === 'produced' &&
          (phase.verdict.verdict === 'correct' || phase.settled === 'contested'));
      if (!canRate) return;
      setBusy(true);
      lockUntil.current = Date.now() + KEY_LOCK_MS;
      const ok = await commit(
        head,
        rating,
        answerMs.current,
        phase.kind === 'written' ? phase.outcome : undefined,
        phase.kind === 'produced' ? phase.outcome : undefined,
        phase.kind === 'dictated'
          ? phase.outcome
          : phase.kind === 'chosen'
            ? chosenOutcome(phase.optionId)
            : undefined,
      );
      setBusy(false);
      if (ok) advance();
    },
    [head, busy, phase, commit, advance, chosenOutcome],
  );

  const choose = useCallback(
    async (option: ExerciseOption) => {
      if (!head || !exercise || busy || phase.kind !== 'question') return;
      answerMs.current = performance.now() - shownAt.current;
      setPhase({ kind: 'chosen', optionId: option.lemmaId, correct: option.correct });
      lockUntil.current = Date.now() + KEY_LOCK_MS;
      if (!option.correct) {
        // Una scelta sbagliata è un "Again": si registra subito, senza chiedere il voto.
        setBusy(true);
        await commit(
          head,
          1,
          answerMs.current,
          undefined,
          undefined,
          chosenOutcome(option.lemmaId),
        );
        setBusy(false);
      }
    },
    [head, exercise, busy, phase.kind, commit, setPhase, chosenOutcome],
  );

  /** Dettato verificato: sbagliato vale «Again» subito, giusto si valuta. */
  const dictated = useCallback(
    async (outcome: ListeningOutcome) => {
      if (!head || phase.kind !== 'question') return;
      answerMs.current = performance.now() - shownAt.current;
      setPhase({ kind: 'dictated', outcome });
      lockUntil.current = Date.now() + KEY_LOCK_MS;
      if (!outcome.correct) {
        setBusy(true);
        await commit(head, 1, answerMs.current, undefined, undefined, outcome);
        setBusy(false);
      }
    },
    [head, phase.kind, commit, setPhase],
  );

  /** Scrittura finita: se è sbagliata vale «Again» e si registra subito, come una scelta sbagliata. */
  const written = useCallback(
    async (outcome: WritingOutcome) => {
      if (!head || phase.kind !== 'question') return;
      answerMs.current = performance.now() - shownAt.current;
      setPhase({ kind: 'written', outcome });
      lockUntil.current = Date.now() + KEY_LOCK_MS;
      if (!outcome.correct) {
        setBusy(true);
        await commit(head, 1, answerMs.current, outcome);
        setBusy(false);
      }
    },
    [head, phase.kind, commit, setPhase],
  );

  /** Produzione valutata: sbagliata vale «Again» subito; «da verificare» aspetta la scelta dello studente. */
  const produced = useCallback(
    async (outcome: ProductionOutcome, verdict: ProductionVerdict) => {
      if (!head || phase.kind !== 'question') return;
      answerMs.current = performance.now() - shownAt.current;
      setPhase({ kind: 'produced', outcome, verdict, settled: null });
      lockUntil.current = Date.now() + KEY_LOCK_MS;
      if (verdict.verdict === 'wrong') {
        setBusy(true);
        await commit(head, 1, answerMs.current, undefined, outcome);
        setBusy(false);
      }
    },
    [head, phase.kind, commit, setPhase],
  );

  /** Contestazione di un esito «da verificare»: si registra, poi si sceglie il voto. */
  const contest = useCallback(async () => {
    if (!head || !exercise?.production || phase.kind !== 'produced' || busy) return;
    if (phase.verdict.verdict !== 'unverified' || phase.settled) return;
    setBusy(true);
    try {
      const prod = exercise.production;
      await repo.contestProduction({
        lemmaId: head.lemmaId,
        kind: prod.kind,
        answer: phase.outcome.answer,
        exampleId: prod.kind === 'translate' ? (prod.example?.id ?? null) : null,
      });
      setPhase({
        ...phase,
        outcome: { ...phase.outcome, contested: true },
        settled: 'contested',
      });
    } catch (e) {
      setMessage(t('study.errorSave', { message: errorMessage(e) }));
    } finally {
      setBusy(false);
    }
  }, [head, exercise, phase, busy, repo, setPhase, t]);

  /** «Era sbagliata»: vale «Again». */
  const admitWrong = useCallback(async () => {
    if (!head || phase.kind !== 'produced' || busy || phase.settled) return;
    setPhase({ ...phase, settled: 'admitted' });
    setBusy(true);
    await commit(head, 1, answerMs.current, undefined, phase.outcome);
    setBusy(false);
  }, [head, phase, busy, commit, setPhase]);

  const next = useCallback(() => {
    const wrongNow =
      (phase.kind === 'chosen' && !phase.correct) ||
      (phase.kind === 'written' && !phase.outcome.correct) ||
      (phase.kind === 'dictated' && !phase.outcome.correct) ||
      (phase.kind === 'produced' &&
        (phase.verdict.verdict === 'wrong' || phase.settled === 'admitted'));
    if (busy || !wrongNow) return;
    advance();
  }, [busy, phase, advance]);

  const skip = useCallback(() => {
    if (busy || queue.length < 2) return;
    setQueue([...queue.slice(1), queue[0]]);
    setPresentation((p) => p + 1);
    setMessage('');
  }, [busy, queue]);

  const undo = useCallback(async () => {
    const last = history.current[history.current.length - 1];
    if (!last || busy) return;
    setBusy(true);
    try {
      if (last.extraEventId) await repo.undoExtraReview(last.extraEventId);
      else if (last.review) await repo.undoReview(last.review.id);
      history.current.pop();
      setHistoryCount(history.current.length);
      setReviewed(history.current.map((h) => h.item.lemmaId));
      setStats((s) => ({
        seen: Math.max(0, s.seen - 1),
        correct: Math.max(0, s.correct - (last.rating >= 2 ? 1 : 0)),
        ms: Math.max(0, s.ms - last.responseMs),
        extra: Math.max(0, s.extra - (last.extra ? 1 : 0)),
      }));
      // L'elemento annullato torna in testa e si riprova subito (da fine sessione si riapre).
      setQueue((q) => [last.item, ...q]);
      setPresentation((p) => p + 1);
      setDone(false);
      setMessage(t('study.undone'));
    } catch (e) {
      setMessage(t('study.errorSave', { message: errorMessage(e) }));
    } finally {
      setBusy(false);
    }
  }, [repo, busy, t]);

  // Scorciatoie: Spazio rivela o prosegue, 1-4 scelgono o valutano, Ctrl/Cmd+Z annulla.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTextTarget(e.target) || e.altKey) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        void undo();
        return;
      }
      if (e.ctrlKey || e.metaKey || done || !exercise) return;
      // Il blocco anti doppio tasto vale per i voti e per «Avanti», non per rivelare la risposta.
      const locked = Date.now() < lockUntil.current;
      if (e.key === ' ' && !isButtonTarget(e.target)) {
        e.preventDefault();
        if (phase.kind === 'question') reveal();
        else if (!locked) next();
      } else if (e.key >= '1' && e.key <= '4' && !locked) {
        const n = Number(e.key);
        if (phase.kind === 'question' && exercise.kind === 'choice') {
          const option = exercise.options[n - 1];
          if (option) void choose(option);
        } else {
          void rate(n as Rating);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, done, exercise, phase.kind, reveal, next, choose, rate]);

  // Swipe (solo se attivo in Impostazioni): destra = Good, sinistra = Again, tocco = rivela.
  useEffect(() => {
    const el = cardRef.current;
    if (!settings.enableSwipe || !el) return;
    let start: { x: number; y: number; t: number } | null = null;
    const onStart = (e: TouchEvent) => {
      // Nell'area di scrittura il dito disegna: niente swipe.
      if (
        e.target instanceof Element &&
        e.target.closest('.writing, .production, .dictation, .player')
      ) {
        start = null;
        return;
      }
      const p = e.changedTouches[0];
      start = { x: p.clientX, y: p.clientY, t: Date.now() };
    };
    const onEnd = (e: TouchEvent) => {
      if (!start || isButtonTarget(e.target)) return;
      const p = e.changedTouches[0];
      const gesture = classifyGesture(
        p.clientX - start.x,
        p.clientY - start.y,
        Date.now() - start.t,
      );
      start = null;
      if (gesture === 'tap' && phase.kind === 'question') reveal();
      else if (gesture === 'right') void rate(3);
      else if (gesture === 'left') void rate(1);
    };
    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchend', onEnd, { passive: true });
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchend', onEnd);
    };
  }, [settings.enableSwipe, phase.kind, reveal, rate, exercise]);

  if (done) {
    return (
      <SessionSummary
        stats={{
          seen: stats.seen,
          correct: stats.correct,
          elapsedMs,
          extra: stats.extra,
        }}
        canUndo={historyCount > 0}
        onUndo={() => void undo()}
        onAgain={onRestart}
        message={message}
        reviewedLemmaIds={reviewed}
      />
    );
  }

  const canRate =
    phase.kind === 'revealed' ||
    (phase.kind === 'chosen' && phase.correct) ||
    (phase.kind === 'written' && phase.outcome.correct) ||
    (phase.kind === 'dictated' && phase.outcome.correct) ||
    (phase.kind === 'produced' &&
      (phase.verdict.verdict === 'correct' || phase.settled === 'contested'));
  const wrong = phase.kind === 'chosen' && !phase.correct;
  const handWrong = phase.kind === 'written' && !phase.outcome.correct;
  const writtenWrong =
    handWrong ||
    (phase.kind === 'dictated' && !phase.outcome.correct) ||
    (phase.kind === 'produced' &&
      (phase.verdict.verdict === 'wrong' || phase.settled === 'admitted'));
  const chosen =
    exercise && phase.kind === 'chosen'
      ? exercise.options.find((o) => o.lemmaId === phase.optionId)
      : undefined;
  const total = stats.seen + queue.length;

  return (
    <section className="session" aria-labelledby="session-title">
      <h1 id="session-title" className="sr-only">
        {t('study.title')}
      </h1>
      <div className="session__bar">
        <p className="session__progress" aria-live="off">
          {t('study.progress', { done: stats.seen, total })}
        </p>
        <progress
          value={stats.seen}
          max={Math.max(1, total)}
          aria-label={t('study.progressLabel')}
        />
        <div className="toolbar">
          <button
            type="button"
            className="button button--secondary"
            onClick={() => void undo()}
            disabled={historyCount === 0 || busy}
            aria-keyshortcuts="Control+Z Meta+Z"
          >
            <Undo2 aria-hidden="true" /> {t('study.undo')}
          </button>
          <button
            type="button"
            className="button button--secondary"
            onClick={skip}
            disabled={queue.length < 2 || busy}
          >
            <SkipForward aria-hidden="true" /> {t('study.skip')}
          </button>
          <button
            type="button"
            className="button button--secondary"
            onClick={() => void finish()}
          >
            <Square aria-hidden="true" /> {t('study.end')}
          </button>
        </div>
      </div>

      <div ref={cardRef} className="card session__card" tabIndex={-1}>
        {exercise ? (
          <ExerciseCard
            exercise={exercise}
            phase={phase}
            onReveal={reveal}
            onChoose={(o) => void choose(o)}
            wordAudio={wordAudioAsset}
            onPlayed={(rate) => {
              if (playback.current.key !== key)
                playback.current = { key, rate, plays: 0 };
              playback.current.rate = rate;
              playback.current.plays += 1;
            }}
            playback={() => ({
              rate: playback.current.rate,
              plays: playback.current.plays,
            })}
            onDictated={(o) => void dictated(o)}
            onWritten={(o) => void written(o)}
            writingPool={writingPool}
            pinyinOf={pinyinOf}
            archive={data.lemmas}
            onProduced={(o, v) => void produced(o, v)}
            onContest={() => void contest()}
            onAdmitWrong={() => void admitWrong()}
            busy={busy}
          />
        ) : (
          <p>{t('common.loading')}</p>
        )}
      </div>

      <div role="status" aria-live="polite" className="session__feedback">
        {phase.kind === 'chosen' && phase.correct && <p>{t('study.feedback.correct')}</p>}
        {phase.kind === 'written' && phase.outcome.correct && (
          <p>{t('study.feedback.correct')}</p>
        )}
        {handWrong && exercise && (
          <p>
            {t('writing.feedbackWrong', {
              word: exercise.lemma.simplified,
              pinyin: exercise.lemma.pinyin,
            })}
          </p>
        )}
        {wrong && exercise && (
          <p>
            {t('study.feedback.wrong', {
              chosen: chosen?.lemma.simplified ?? '',
              pinyin: chosen?.lemma.pinyin ?? '',
              meaning: chosen ? meaningText(chosen.lemma) : '',
              word: exercise.lemma.simplified,
              answerPinyin: exercise.lemma.pinyin,
              answerMeaning: meaningText(exercise.lemma),
            })}
          </p>
        )}
        {message && <p>{message}</p>}
      </div>

      {canRate && <RatingBar onRate={(r) => void rate(r)} disabled={busy} />}
      {(wrong || writtenWrong) && (
        <button
          type="button"
          className="button"
          onClick={next}
          disabled={busy}
          aria-keyshortcuts="Space"
        >
          {t('study.next')}
        </button>
      )}
      <p className="muted small">{t('study.shortcuts')}</p>
    </section>
  );
}
