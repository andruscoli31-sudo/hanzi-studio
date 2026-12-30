// Sessione di ripasso: coda, esercizio corrente, voto con carta successiva immediata, salvataggio in sottofondo, annullamento, tastiera e swipe.
import { Loading } from '../../app/Quiet';
import { meaningText } from '../../core/lemmaText';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, ReactNode } from 'react';
import { Pencil, SkipForward, Square, Star, Undo2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { buildExercise, hashString, seededRandom } from '../../core/exercises';
import type { Exercise, ExerciseOption } from '../../core/exercises';
import { charPinyinMap } from '../../core/handwriting';
import type { WritingOutcome } from '../../core/handwriting';
import type { ProductionOutcome, ProductionVerdict } from '../../core/production';
import { recordingOf } from '../../app/wordRecordings';
import { settingStorageKey } from '../../core/settingsRegistry';
import { isTapMove, swipeRating } from '../../core/gesture';
import { isFlipKey, isUndoKey, ratingFromKey } from '../../core/studyKeys';
import type {
  Lemma,
  MediaAsset,
  Rating,
  ReviewRecord,
  StudySession,
} from '../../core/model';
import type { AudioSource, ListeningOutcome } from '../../core/listening';
import { writtenLemmaId } from '../../core/confusions';
import { mostSimilar } from '../../core/similarity';
import { similarityOf } from '../../core/studyQueue';
import { ConfusionStrip } from './ConfusionStrip';
import { wordAudio } from '../../core/audio';
import type { QueueItem, StudyData } from '../../core/studyQueue';
import type { StudySettings } from '../../core/studySettings';
import { errorMessage } from '../../core/errorMessage';
import type { ArchiveRepository, ReviewInput } from '../../data/repository';
import { ExerciseCard } from './ExerciseCard';
import { MatchingCard } from './MatchingCard';
import {
  buildMatchingRound,
  matchingCompetency,
  type MatchingOutcome,
} from '../../core/matching';
import { LemmaSheet } from './LemmaSheet';
import { DeepenSheet } from './DeepenSheet';
import type { Phase } from './ExerciseCard';
import { RatingBar } from './RatingBar';
import { SessionSummary } from './SessionSummary';
import { saveSessionPoint } from './resumeSession';
import type { SessionPoint } from './resumeSession';
import { RelationSheet } from './RelationSheet';

interface Props {
  /** Barra dei filtri a chip, sotto la barra in alto (solo nella sessione). */
  header?: ReactNode;
  /** Prima sessione dopo il primo avvio: una riga spiega come si usa la carta. */
  firstTime?: boolean;
  repo: ArchiveRepository;
  data: StudyData;
  settings: StudySettings;
  session: StudySession;
  initialQueue: QueueItem[];
  onRestart: () => void;
  /** Sessione ripresa da Interactive: conteggi e parole già viste prima di uscire. */
  resumed?: Pick<SessionPoint, 'stats' | 'reviewed'> | null;
  /** Ripasso infinito (fase 6): risposte extra; lo stato cambia solo se l'impostazione lo prevede. */
  extra?: { updatesState: boolean } | null;
  /** Contenuto dell'AI da mostrare a metà delle carte o alla fine. */
  interlude?: { atEnd: boolean; render: (cards: boolean) => ReactNode } | null;
  /** Attese (ms) tra i tentativi quando il salvataggio fallisce; dopo l'ultima si avvisa. Prova: `[0, 0]`. */
  saveRetryDelaysMs?: readonly number[];
}

/** Stato del salvataggio di una risposta: la carta successiva compare subito, la scrittura segue in sottofondo. */
type SaveStatus = 'pending' | 'saved' | 'failed';

interface HistoryEntry {
  /** Giro di accoppiamento: le sue sei risposte condividono lo stesso gruppo e si annullano insieme. */
  group?: string;
  review: ReviewRecord | null;
  extraEventId: string | null;
  item: QueueItem;
  rating: Rating;
  responseMs: number;
  extra: boolean;
  /** Dati da scrivere: servono per riprovare. */
  input: ReviewInput;
  status: SaveStatus;
  /** Si risolve quando la scrittura è finita, riuscita o fallita per sempre (non rifiuta mai). */
  settled: Promise<void>;
}

interface Loaded {
  exercise: Exercise;
  wordAudio: MediaAsset | null;
}

/** Solo un blocco anti doppio tocco: un tasto o un tocco ripetuto non vota due volte (nessuna attesa dopo il voto). */
const DOUBLE_TAP_LOCK_MS = 80;
/** Tentativi di salvataggio dopo un errore: attese in ms (poi si avvisa e si offre «Riprova»). */
const SAVE_RETRY_DELAYS_MS: readonly number[] = [500, 1000, 2000, 4000, 8000];
/** Esercizi già costruiti tenuti in memoria (corrente, successivo e qualche precedente). */
const LOAD_CACHE_SIZE = 6;
/** Aree in cui il dito disegna o scrive: né swipe né giro con un tocco. */
/** Millisecondi di pressione ferma per aprire il foglio della parola. */
const LONG_PRESS_MS = 550;

const DRAWING_AREA =
  '.writing, .production, .dictation, .player, input, textarea, select';
const NO_FLIP_AREA = `button, a, summary, audio, ${DRAWING_AREA}`;

const isTextTarget = (el: EventTarget | null) =>
  el instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
const isButtonTarget = (el: EventTarget | null) =>
  el instanceof HTMLElement && el.closest('button, a, summary') !== null;
const inArea = (el: EventTarget | null, selector: string) =>
  el instanceof Element && el.closest(selector) !== null;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Lo swipe sulla carta di solo riconoscimento (fronte, senza girarla) dà il voto direttamente:
 * la competenza è il riconoscimento e non ha una risposta da scegliere prima.
 */
function canSwipeFromFront(phase: Phase, exercise: Exercise | null): boolean {
  return (
    phase.kind === 'question' &&
    exercise !== null &&
    exercise.competency === 'recognition' &&
    !exercise.listening
  );
}

/** Si può dare il voto: risposta rivelata, scelta giusta, scrittura/dettato/produzione corretti o contestati. */
function canRatePhase(phase: Phase): boolean {
  return (
    phase.kind === 'revealed' ||
    (phase.kind === 'chosen' && phase.correct) ||
    (phase.kind === 'written' && phase.outcome.correct) ||
    (phase.kind === 'dictated' && phase.outcome.correct) ||
    (phase.kind === 'produced' &&
      (phase.verdict.verdict === 'correct' || phase.settled === 'contested'))
  );
}

/** Avviso di salvataggio: si riprova da soli; se non riesce, si dice e si può riprovare a mano. */
function SaveIssue({
  issue,
  onRetry,
}: {
  issue: { kind: 'retry' | 'failed'; message: string };
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="alert" role="alert" data-testid="save-issue">
      <p>
        {issue.kind === 'retry'
          ? t('study.saveRetry')
          : t('study.saveFailed', { message: issue.message })}
      </p>
      {issue.kind === 'failed' && (
        <button type="button" className="button button--secondary" onClick={onRetry}>
          {t('study.saveRetryNow')}
        </button>
      )}
    </div>
  );
}

export function StudyRunner({
  header = null,
  firstTime = false,
  repo,
  data,
  settings,
  session,
  initialQueue,
  onRestart,
  resumed = null,
  extra = null,
  interlude,
  saveRetryDelaysMs = SAVE_RETRY_DELAYS_MS,
}: Props) {
  const { t } = useTranslation();
  const [queue, setQueue] = useState<QueueItem[]>(initialQueue);
  const [done, setDone] = useState(false);
  const [reviewed, setReviewed] = useState<string[]>(resumed?.reviewed ?? []);
  const [stats, setStats] = useState(
    resumed?.stats ?? { seen: 0, correct: 0, ms: 0, extra: 0 },
  );
  const [historyCount, setHistoryCount] = useState(0);
  /** Cambia a ogni modifica della coda, così la scheda e la fase si azzerano da sole. */
  const [presentation, setPresentation] = useState(0);
  /** Esercizi costruiti, per chiave: quello corrente e il successivo (già pronto prima del voto). */
  const [loadedMap, setLoadedMap] = useState<Record<string, Loaded>>({});
  const [phaseState, setPhaseState] = useState<{ key: string; phase: Phase } | null>(
    null,
  );
  const [message, setMessage] = useState('');
  /** Occupato solo durante l'annullamento o la contestazione: il voto non aspetta più la scrittura. */
  const [busy, setBusy] = useState(false);
  const [saveIssue, setSaveIssue] = useState<{
    kind: 'retry' | 'failed';
    message: string;
  } | null>(null);
  const [startedAt] = useState(() => Date.now());
  /** Riproduzione automatica della parola, dalle impostazioni dell'audio. */
  const [autoPlay, setAutoPlay] = useState('off');
  useEffect(() => {
    void repo
      .getSetting<string>(settingStorageKey('autoplay'))
      .then((v) => setAutoPlay(v ?? 'off'))
      .catch(() => undefined);
  }, [repo]);
  const [elapsedMs, setElapsedMs] = useState(0);

  const history = useRef<HistoryEntry[]>([]);
  const shownAt = useRef(0);
  const answerMs = useRef(0);
  const lockUntil = useRef(0);
  const cardRef = useRef<HTMLDivElement>(null);
  /** Le scritture si accodano una dopo l'altra: l'ordine delle risposte resta quello dato. */
  const writeChain = useRef<Promise<void>>(Promise.resolve());
  /** Chiavi di esercizi già richiesti (non si costruiscono due volte). */
  const requested = useRef(new Set<string>());
  /** Chiave della scheda già votata: una scheda si vota una sola volta. */
  const committedFor = useRef('');
  const keyRef = useRef('');
  /** Dopo uno swipe col mouse arriva anche un «click»: non deve girare la carta successiva. */
  const suppressClick = useRef(false);
  /** Pressione prolungata sulla carta: foglio con le informazioni della parola. */
  const [sheetLemma, setSheetLemma] = useState<Lemma | null>(null);
  const [deepenLemma, setDeepenLemma] = useState<Lemma | null>(null);
  const [treeLemma, setTreeLemma] = useState<Lemma | null>(null);
  const longPress = useRef<number | null>(null);
  const cancelLongPress = () => {
    if (longPress.current !== null) window.clearTimeout(longPress.current);
    longPress.current = null;
  };

  const head = queue[0];
  const following = queue[1];
  const key = head
    ? head.matching
      ? `matching|${head.matching.variant}|${head.matching.lemmaIds.join(',')}|${presentation}`
      : `${head.lemmaId}|${head.competency}|${presentation}`
    : '';
  /** Chiave che avrà la carta successiva dopo un voto (la presentazione sale di uno). */
  const nextKey = following
    ? `${following.lemmaId}|${following.competency}|${presentation + 1}`
    : '';
  const exercise = loadedMap[key]?.exercise ?? null;

  /** Preferite cambiate in questa sessione (la parola in carta resta quella del lemma). */
  const [favOverride, setFavOverride] = useState<Record<string, boolean>>({});
  const favorite = exercise
    ? (favOverride[exercise.lemma.id] ?? Boolean(exercise.lemma.favorite))
    : false;
  const toggleFavorite = async () => {
    if (!exercise) return;
    const id = exercise.lemma.id;
    const next = !favorite;
    setFavOverride((o) => ({ ...o, [id]: next }));
    await repo.setFavorite(id, next);
  };
  const wordAudioAsset = loadedMap[key]?.wordAudio ?? null;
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

  useEffect(() => {
    keyRef.current = key;
  }, [key]);

  /** Parola appena sbagliata per cui si può indicare la parola confusa (facoltativo). */
  const [ask, setAsk] = useState<{
    entry: HistoryEntry;
    lemma: Lemma;
    candidates: Lemma[];
  } | null>(null);
  const similarity = useRef<ReturnType<typeof similarityOf> | null>(null);
  // Tutto l'archivio, anche se la sessione è ristretta da un filtro.
  const archive = data.archive ?? data.lemmas;
  const markConfused = async (other: Lemma) => {
    if (!ask) return;
    const { entry, lemma: target } = ask;
    setAsk(null);
    try {
      await entry.settled;
      if (!entry.review) return;
      await repo.setConfusion(entry.review.id, other.id);
      setMessage(
        t('confusion.saved', { word: target.simplified, other: other.simplified }),
      );
    } catch (e) {
      setMessage(t('study.errorSave', { message: errorMessage(e) }));
    }
  };

  /** Costruisce un esercizio (le frasi d'esempio si leggono solo per la lacuna) e lo tiene per chiave. */
  const loadOne = useCallback(
    async (item: QueueItem, k: string) => {
      if (item.matching) return;
      const target = lemmaById.get(item.lemmaId);
      if (!target) return;
      const [examples, audio] = await Promise.all([
        item.competency === 'cloze' ||
        item.competency === 'production' ||
        item.competency === 'listening'
          ? repo.listExamples(target.id)
          : Promise.resolve([]),
        repo.listAudio(target.id),
      ]);
      const reps =
        data.states.find(
          (s) => s.lemmaId === target.id && s.competency === item.competency,
        )?.reps ?? 0;
      const built = buildExercise({
        competency: item.competency,
        lemma: target,
        pool: data.lemmas,
        examples,
        rng: seededRandom(hashString(`${session.id}|${k}`)),
        rotation: reps,
        audio,
        spoken: data.syntheticVoice === true,
        recorded: data.recordedLemmaIds?.has(target.id) === true,
      });
      setLoadedMap((m) => {
        const next = {
          ...m,
          [k]: { exercise: built, wordAudio: wordAudio(audio) ?? null },
        };
        const keys = Object.keys(next);
        for (const old of keys.slice(0, Math.max(0, keys.length - LOAD_CACHE_SIZE)))
          delete next[old];
        return next;
      });
    },
    [data, lemmaById, repo, session.id],
  );

  // Prepara la carta corrente e, già prima del voto, la successiva: così compare subito dopo il voto.
  useEffect(() => {
    if (done) return;
    const wanted: [QueueItem, string][] = [];
    if (head) wanted.push([head, key]);
    if (following) wanted.push([following, nextKey]);
    for (const [item, k] of wanted) {
      if (requested.current.has(k)) continue;
      requested.current.add(k);
      loadOne(item, k).catch((e: unknown) => {
        requested.current.delete(k);
        setMessage(t('study.errorSave', { message: errorMessage(e) }));
      });
    }
  }, [done, head, following, key, nextKey, loadOne, t]);

  // Il tempo di risposta parte da quando la carta è sul schermo.
  useEffect(() => {
    if (!exercise) return;
    shownAt.current = performance.now();
    playback.current = { key, rate: 1, plays: 0 };
  }, [exercise, key]);

  const setPhase = useCallback((p: Phase) => setPhaseState({ key, phase: p }), [key]);

  const finish = useCallback(async () => {
    setElapsedMs(Date.now() - startedAt);
    setDone(true);
    // Prima di chiudere la sessione si aspettano le scritture ancora in corso.
    await writeChain.current;
    try {
      await repo.finishSession(session.id);
    } catch (e) {
      setMessage(t('study.errorSave', { message: errorMessage(e) }));
    }
  }, [repo, session.id, startedAt, t]);

  const navigate = useNavigate();
  /** Termina: chiude la sessione e torna alla Home. */
  const endAndHome = useCallback(async () => {
    await finish();
    navigate('/');
  }, [finish, navigate]);

  /** Scrive una risposta in sottofondo; se fallisce riprova, poi avvisa. Non rifiuta mai. */
  const startWrite = useCallback(
    (entry: HistoryEntry) => {
      entry.status = 'pending';
      const run = async () => {
        for (let attempt = 0; ; attempt++) {
          try {
            // Decisione A: nel ripasso infinito, di default solo un evento extra (stato e scadenza invariati).
            if (extra && !extra.updatesState) {
              const { eventId } = await repo.recordExtraReview(entry.input);
              entry.extraEventId = eventId;
            } else {
              const { review } = await repo.recordReview({
                ...entry.input,
                extra: !!extra,
              });
              entry.review = review;
            }
            entry.status = 'saved';
            setSaveIssue((prev) =>
              history.current.some((h) => h.status === 'failed') ? prev : null,
            );
            return;
          } catch (e) {
            const delay = saveRetryDelaysMs[attempt];
            if (delay === undefined) {
              entry.status = 'failed';
              setSaveIssue({ kind: 'failed', message: errorMessage(e) });
              return;
            }
            setSaveIssue({ kind: 'retry', message: errorMessage(e) });
            await sleep(delay);
          }
        }
      };
      entry.settled = writeChain.current = writeChain.current.then(run);
    },
    [repo, extra, saveRetryDelaysMs],
  );

  /** Riprova le risposte che non si sono salvate. */
  const retryFailed = useCallback(() => {
    setSaveIssue(null);
    for (const entry of history.current) if (entry.status === 'failed') startWrite(entry);
  }, [startWrite]);

  /**
   * Registra la risposta: contatori e cronologia subito (la carta successiva non aspetta), scrittura in
   * sottofondo. Una scheda si vota una sola volta.
   */
  const commit = useCallback(
    (
      item: QueueItem,
      rating: Rating,
      responseMs: number,
      writing?: WritingOutcome,
      production?: ProductionOutcome,
      listening?: ListeningOutcome,
    ): HistoryEntry | null => {
      if (committedFor.current === keyRef.current) return null;
      committedFor.current = keyRef.current;
      setAsk(null);
      // Scritta un'altra parola dell'archivio al posto di quella giusta: si ricorda quale.
      const typed =
        rating !== 1
          ? null
          : production && production.kind !== 'translate'
            ? production.answer
            : listening?.kind === 'dictation' && listening.target === 'word'
              ? listening.answer
              : null;
      const confusedWith = typed && writtenLemmaId(typed, item.lemmaId, archive);
      // La fonte del suono resta nella risposta: file importato, registrazione di una persona o voce sintetica.
      const audioSource: AudioSource | undefined =
        item.competency === 'listening' && exercise?.listening
          ? exercise.listening.asset
            ? 'imported'
            : recordingOf(
                  exercise.listening.target.chinese,
                  exercise.listening.target.pinyin,
                )?.source === 'person'
              ? 'recorded'
              : 'tts'
          : undefined;
      const entry: HistoryEntry = {
        item,
        rating,
        responseMs,
        extra: !!extra,
        review: null,
        extraEventId: null,
        status: 'pending',
        settled: Promise.resolve(),
        input: {
          lemmaId: item.lemmaId,
          competency: item.competency,
          rating,
          responseMs,
          sessionId: session.id,
          ...(writing ? { writing } : {}),
          ...(production ? { production } : {}),
          ...(listening ? { listening } : {}),
          ...(audioSource ? { audioSource } : {}),
          ...(confusedWith ? { confusedWith } : {}),
        },
      };
      history.current.push(entry);
      setHistoryCount(history.current.length);
      setReviewed(history.current.map((h) => h.item.lemmaId));
      setStats((s) => ({
        seen: s.seen + 1,
        correct: s.correct + (rating >= 2 ? 1 : 0),
        ms: s.ms + responseMs,
        extra: s.extra + (extra ? 1 : 0),
      }));
      startWrite(entry);
      return entry;
    },
    [session.id, extra, exercise, startWrite, archive],
  );

  /** Passa all'elemento successivo, o chiude la sessione se la coda è finita o il tempo è scaduto. */
  /** Giro di accoppiamento in corso: sei parole della coda, costruito una volta per presentazione. */
  const matchingRound = useMemo(() => {
    if (!head?.matching) return null;
    const subset = head.matching.lemmaIds
      .map((id) => lemmaById.get(id))
      .filter((l): l is Lemma => Boolean(l));
    return buildMatchingRound(subset, head.matching.variant, Math.random);
    // Il giro cambia solo quando cambia la presentazione o la chiave del giro.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, lemmaById]);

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

  /** Esito di un giro: sei risposte, ognuna per la sua parola, con un solo gruppo per l'annullamento. */
  const commitMatching = useCallback(
    (item: QueueItem, outcomes: MatchingOutcome[], responseMs: number) => {
      if (committedFor.current === keyRef.current) return;
      committedFor.current = keyRef.current;
      const group = `${keyRef.current}|${Date.now()}`;
      const competency = matchingCompetency(item.matching!.variant);
      const roundId = crypto.randomUUID();
      for (const o of outcomes) {
        const entry: HistoryEntry = {
          group,
          item,
          rating: o.rating,
          responseMs,
          extra: !!extra,
          review: null,
          extraEventId: null,
          status: 'pending',
          settled: Promise.resolve(),
          input: {
            lemmaId: o.lemmaId,
            competency,
            rating: o.rating,
            responseMs,
            sessionId: session.id,
            roundId,
          },
        };
        history.current.push(entry);
        setStats((s) => ({
          seen: s.seen + 1,
          correct: s.correct + (o.rating >= 2 ? 1 : 0),
          ms: s.ms + responseMs,
          extra: s.extra + (extra ? 1 : 0),
        }));
        startWrite(entry);
      }
      setHistoryCount(history.current.length);
      setReviewed(history.current.map((h) => h.item.lemmaId));
    },
    [session.id, extra, startWrite],
  );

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

  /** Gira avanti e indietro la carta già rivelata: il voto resta quello del retro. */
  const toggleFace = useCallback(() => {
    if (phase.kind !== 'revealed') return;
    setPhase({ kind: 'revealed', front: phase.front !== true });
  }, [phase, setPhase]);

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

  /** Voto: registrato in memoria e la carta successiva compare subito; la scrittura segue in sottofondo. */
  const rate = useCallback(
    (rating: Rating, fromFront = false) => {
      // Il doppio voto sulla stessa scheda lo evita `commit`; il blocco di 80 ms vale solo per i tasti.
      if (!head || busy) return;
      if (!canRatePhase(phase) && !(fromFront && canSwipeFromFront(phase, exercise)))
        return;
      // Dal fronte la carta non è mai stata girata: il tempo si misura ora (altrimenti resta quello della carta prima).
      if (phase.kind === 'question')
        answerMs.current = performance.now() - shownAt.current;
      lockUntil.current = Date.now() + DOUBLE_TAP_LOCK_MS;
      const entry = commit(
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
      // «Di nuovo» dato da sé: sotto la carta dopo si può dire, se si vuole, con quale parola la si è confusa.
      if (entry && rating === 1 && exercise && !(extra && !extra.updatesState)) {
        similarity.current ??= similarityOf(data);
        setAsk({
          entry,
          lemma: exercise.lemma,
          candidates: mostSimilar(exercise.lemma, archive, similarity.current),
        });
      }
      advance();
    },
    [head, busy, phase, exercise, commit, advance, chosenOutcome, extra, data, archive],
  );

  const choose = useCallback(
    (option: ExerciseOption) => {
      if (!head || !exercise || busy || phase.kind !== 'question') return;
      answerMs.current = performance.now() - shownAt.current;
      setPhase({ kind: 'chosen', optionId: option.lemmaId, correct: option.correct });
      lockUntil.current = Date.now() + DOUBLE_TAP_LOCK_MS;
      // Una scelta sbagliata è un "Again": si registra subito, senza chiedere il voto.
      if (!option.correct)
        commit(
          head,
          1,
          answerMs.current,
          undefined,
          undefined,
          chosenOutcome(option.lemmaId),
        );
    },
    [head, exercise, busy, phase.kind, commit, setPhase, chosenOutcome],
  );

  /** Dettato verificato: sbagliato vale «Again» subito, giusto si valuta. */
  const dictated = useCallback(
    (outcome: ListeningOutcome) => {
      if (!head || phase.kind !== 'question') return;
      answerMs.current = performance.now() - shownAt.current;
      setPhase({ kind: 'dictated', outcome });
      lockUntil.current = Date.now() + DOUBLE_TAP_LOCK_MS;
      if (!outcome.correct)
        commit(head, 1, answerMs.current, undefined, undefined, outcome);
    },
    [head, phase.kind, commit, setPhase],
  );

  /** Scrittura finita: se è sbagliata vale «Again» e si registra subito, come una scelta sbagliata. */
  const written = useCallback(
    (outcome: WritingOutcome) => {
      if (!head || phase.kind !== 'question') return;
      answerMs.current = performance.now() - shownAt.current;
      setPhase({ kind: 'written', outcome });
      lockUntil.current = Date.now() + DOUBLE_TAP_LOCK_MS;
      if (!outcome.correct) commit(head, 1, answerMs.current, outcome);
    },
    [head, phase.kind, commit, setPhase],
  );

  /** Produzione valutata: sbagliata vale «Again» subito; «da verificare» aspetta la scelta dello studente. */
  const produced = useCallback(
    (outcome: ProductionOutcome, verdict: ProductionVerdict) => {
      if (!head || phase.kind !== 'question') return;
      answerMs.current = performance.now() - shownAt.current;
      setPhase({ kind: 'produced', outcome, verdict, settled: null });
      lockUntil.current = Date.now() + DOUBLE_TAP_LOCK_MS;
      if (verdict.verdict === 'wrong')
        commit(head, 1, answerMs.current, undefined, outcome);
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
  const admitWrong = useCallback(() => {
    if (!head || phase.kind !== 'produced' || busy || phase.settled) return;
    setPhase({ ...phase, settled: 'admitted' });
    commit(head, 1, answerMs.current, undefined, phase.outcome);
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

  /** Annulla l'ultima risposta; se la scrittura è ancora in corso, prima la aspetta. */
  const undo = useCallback(async () => {
    const last = history.current[history.current.length - 1];
    if (!last || busy) return;
    setAsk(null);
    setBusy(true);
    try {
      await last.settled;
      // Una risposta mai salvata (scrittura fallita) non ha niente da annullare nell'archivio.
      const batch = last.group
        ? history.current.filter((h) => h.group === last.group)
        : [last];
      for (const e of [...batch].reverse()) {
        await e.settled;
        if (e.status !== 'saved') continue;
        if (e.extraEventId) await repo.undoExtraReview(e.extraEventId);
        else if (e.review) await repo.undoReview(e.review.id);
      }
      history.current = history.current.filter((h) => !batch.includes(h));
      setHistoryCount(history.current.length);
      setReviewed(history.current.map((h) => h.item.lemmaId));
      setSaveIssue((prev) =>
        history.current.some((h) => h.status === 'failed') ? prev : null,
      );
      setStats((s) => ({
        seen: Math.max(0, s.seen - batch.length),
        correct: Math.max(0, s.correct - batch.filter((e) => e.rating >= 2).length),
        ms: Math.max(0, s.ms - batch.reduce((n, e) => n + e.responseMs, 0)),
        extra: Math.max(0, s.extra - batch.filter((e) => e.extra).length),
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

  // A metà delle carte, con una carta nuova già pronta: la sessione resta com'è, nascosta sotto il contenuto.
  const [half] = useState(() => Math.ceil(initialQueue.length / 2));
  const inBetween =
    !!interlude &&
    !interlude.atEnd &&
    !done &&
    stats.seen >= half &&
    phase.kind === 'question';
  useEffect(() => {
    // Il tempo passato a leggere non conta come tempo di risposta della carta.
    if (!inBetween) shownAt.current = performance.now();
  }, [inBetween]);

  // Tastiera: Spazio o Invio girano (o proseguono), 1-4 scelgono o votano, Backspace, Z o Ctrl/Cmd+Z annullano.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (inBetween || isTextTarget(e.target) || e.altKey) return;
      if (isUndoKey(e)) {
        e.preventDefault();
        void undo();
        return;
      }
      if (e.ctrlKey || e.metaKey || done || !exercise) return;
      // Il blocco anti doppio tasto vale per i voti e per «Avanti», non per girare la carta.
      const locked = Date.now() < lockUntil.current;
      const rating = ratingFromKey(e.key);
      if (isFlipKey(e) && !isButtonTarget(e.target)) {
        e.preventDefault();
        if (phase.kind === 'question') reveal();
        else if (phase.kind === 'revealed') toggleFace();
        else if (!locked) next();
      } else if (rating && !locked) {
        if (phase.kind === 'question' && exercise.kind === 'choice') {
          const option = exercise.options[rating - 1];
          if (option) choose(option);
        } else {
          rate(rating);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, done, inBetween, exercise, phase, toggleFace, reveal, next, choose, rate]);

  // Swipe diagonale (acceso di default): una direzione per voto; vale quando la carta è girata.
  useEffect(() => {
    const el = cardRef.current;
    if (!settings.enableSwipe || !el) return;
    let start: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => {
      suppressClick.current = false;
      cancelLongPress();
      // Il foglio si apre dopo una pressione ferma: il tocco breve gira la carta come sempre.
      if (e.pointerType !== 'mouse' || e.button === 0) {
        const lemmaNow = exercise?.lemma ?? null;
        if (
          lemmaNow &&
          !inArea(e.target, DRAWING_AREA) &&
          !inArea(e.target, NO_FLIP_AREA)
        ) {
          longPress.current = window.setTimeout(() => {
            longPress.current = null;
            suppressClick.current = true;
            start = null;
            setSheetLemma(lemmaNow);
          }, LONG_PRESS_MS);
        }
      }
      // Nell'area di scrittura il dito disegna: niente swipe.
      if (
        (e.pointerType === 'mouse' && e.button !== 0) ||
        inArea(e.target, DRAWING_AREA)
      ) {
        start = null;
        return;
      }
      start = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e: PointerEvent) => {
      cancelLongPress();
      if (!start) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      start = null;
      // Un gesto che si è mosso non deve girare anche la carta (il «click» che segue).
      if (!isTapMove(dx, dy)) suppressClick.current = true;
      const rating = swipeRating(dx, dy, settings.swipeThreshold, settings.swipeMap);
      if (rating) {
        // Esce nella direzione del gesto, poi il voto (dal fronte se è solo riconoscimento).
        el.style.transition = 'transform 180ms ease-out';
        el.style.transform = `translate(${dx * 4}px, ${dy * 4}px) rotate(${dx / 10}deg)`;
        window.setTimeout(() => {
          el.style.transition = '';
          el.style.transform = '';
        }, 200);
        rate(rating, true);
      } else {
        // Torna al centro.
        el.style.transition = 'transform 180ms ease-out';
        el.style.transform = '';
      }
    };
    const onMove = (e: PointerEvent) => {
      if (!start) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (!isTapMove(dx, dy)) {
        cancelLongPress();
        // La carta segue il dito e ruota un po' (come nella vecchia app).
        el.style.transition = 'none';
        el.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 20}deg)`;
      }
    };
    const onCancel = () => {
      cancelLongPress();
      start = null;
      el.style.transition = '';
      el.style.transform = '';
    };
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  }, [
    settings.enableSwipe,
    settings.swipeThreshold,
    settings.swipeMap,
    rate,
    exercise,
    phase.kind,
  ]);

  /** Un tocco sulla carta la gira (non sui pulsanti, sul lettore audio e sulle aree di scrittura). */
  const onCardClick = (e: ReactMouseEvent) => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    if (inArea(e.target, NO_FLIP_AREA)) return;
    if (phase.kind === 'revealed') toggleFace();
    else reveal();
  };

  if (done && interlude) return interlude.render(false);
  if (done) {
    return (
      <>
        {saveIssue && <SaveIssue issue={saveIssue} onRetry={retryFailed} />}
        <SessionSummary
          stats={{
            seen: stats.seen,
            correct: stats.correct,
            elapsedMs,
            extra: stats.extra,
          }}
          canUndo={historyCount > 0}
          onUndo={() => void undo()}
          // Si riparte dopo che le ultime risposte sono state scritte: la nuova coda le vede.
          onAgain={() => void writeChain.current.then(onRestart)}
          message={message}
          reviewedLemmaIds={reviewed}
          sessionId={session.id}
        />
      </>
    );
  }

  const canRate = canRatePhase(phase);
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
    <>
      {inBetween && interlude?.render(true)}
      <section
        className="session"
        style={inBetween ? { display: 'none' } : undefined}
        aria-labelledby="session-title"
        data-mode={exercise?.competency}
      >
        <h1 id="session-title" className="sr-only">
          {t('study.title')}
        </h1>
        {firstTime && stats.seen === 0 && (
          <p className="session__first" data-testid="first-card-hint">
            {t('firstRun.card')}
          </p>
        )}
        <div className="session__bar">
          <div className="session__top">
            <button
              type="button"
              className="button session__end"
              onClick={() => void endAndHome()}
            >
              <Square aria-hidden="true" /> {t('study.end')}
            </button>
            <p className="session__progress" aria-live="off">
              {t('study.progress', { done: stats.seen, total })}
            </p>
          </div>
          {header}
          <progress
            value={stats.seen}
            max={Math.max(1, total)}
            aria-label={t('study.progressLabel')}
          />
        </div>

        <div
          ref={cardRef}
          className="card session__card"
          tabIndex={-1}
          data-swipe={
            settings.enableSwipe && (canRate || canSwipeFromFront(phase, exercise))
              ? 'on'
              : 'off'
          }
          onClick={onCardClick}
        >
          {head?.matching && matchingRound ? (
            <MatchingCard
              key={key}
              round={matchingRound}
              onDone={(outcomes) => {
                if (!head) return;
                commitMatching(head, outcomes, performance.now() - shownAt.current);
                advance();
              }}
            />
          ) : head?.matching ? (
            // Giro senza due parole utilizzabili: si passa oltre.
            <div className="matching__actions">
              <button type="button" className="btn btn--primary" onClick={advance}>
                {t('study.matching.next')}
              </button>
            </div>
          ) : exercise ? (
            <ExerciseCard
              autoPlay={autoPlay}
              exercise={exercise}
              phase={phase}
              onReveal={reveal}
              onChoose={choose}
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
              onDictated={dictated}
              onWritten={written}
              writingPool={writingPool}
              pinyinOf={pinyinOf}
              archive={archive}
              onProduced={produced}
              onContest={() => void contest()}
              onAdmitWrong={admitWrong}
              busy={busy}
            />
          ) : (
            <Loading />
          )}
        </div>

        {ask && phase.kind === 'question' && (
          <ConfusionStrip
            key={ask.lemma.id}
            lemma={ask.lemma}
            candidates={ask.candidates}
            archive={archive}
            onPick={(l) => void markConfused(l)}
            onClose={() => setAsk(null)}
          />
        )}
        <div role="status" aria-live="polite" className="session__feedback">
          {phase.kind === 'chosen' && phase.correct && (
            <p>{t('study.feedback.correct')}</p>
          )}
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
        {saveIssue && <SaveIssue issue={saveIssue} onRetry={retryFailed} />}

        {treeLemma && (
          <RelationSheet lemma={treeLemma} onClose={() => setTreeLemma(null)} />
        )}
        {deepenLemma && (
          <DeepenSheet
            key={deepenLemma.id}
            lemma={deepenLemma}
            onClose={() => setDeepenLemma(null)}
            beforeLeave={async () => {
              // Le risposte già date si salvano prima di uscire; la carta corrente torna per prima.
              await writeChain.current;
              // Una carta già votata (scelta sbagliata) non si ripropone.
              const rest = committedFor.current === key ? queue.slice(1) : queue;
              return saveSessionPoint({ session, queue: rest, stats, reviewed });
            }}
          />
        )}
        {sheetLemma && (
          <LemmaSheet
            lemma={sheetLemma}
            onClose={() => setSheetLemma(null)}
            onArchived={(lemmaId) => {
              // La parola archiviata non si ripropone: si passa alla carta successiva, se c'è.
              setSheetLemma(null);
              // Via da questa sessione tutte le schede della parola; la successiva diventa la corrente.
              setQueue((q) => q.filter((item) => item.lemmaId !== lemmaId));
              setPresentation((p) => p + 1);
              setMessage('');
            }}
          />
        )}
        {canRate && <RatingBar onRate={(r) => rate(r)} disabled={busy} />}
        {exercise && (
          <div className="session__actions" data-testid="session-actions">
            <button
              type="button"
              className="session__deepen"
              onClick={() => setDeepenLemma(exercise.lemma)}
            >
              {t('study.sheet.deepen')}
            </button>
            <button
              type="button"
              className="session__deepen"
              onClick={() => setTreeLemma(exercise.lemma)}
            >
              {t('study.sheet.network')}
            </button>
            <div className="session__orbs">
              <Link
                className="session__orb session__orb--edit"
                to={`/archivio/lemma/${exercise.lemma.id}/modifica`}
                aria-label={t('study.sessionActions.note')}
              >
                <Pencil aria-hidden="true" />
              </Link>
              <button
                type="button"
                className="session__orb session__orb--fav"
                aria-pressed={favorite}
                aria-label={t('study.sheet.favorite')}
                onClick={() => void toggleFavorite()}
              >
                <Star aria-hidden="true" fill={favorite ? 'currentColor' : 'none'} />
              </button>
              <button
                type="button"
                className="session__orb session__orb--skip"
                onClick={skip}
                disabled={queue.length < 2 || busy}
                aria-label={t('study.skip')}
              >
                <SkipForward aria-hidden="true" />
              </button>
            </div>
            <button
              type="button"
              className="button button--secondary session__undo"
              onClick={() => void undo()}
              disabled={historyCount === 0 || busy}
              aria-keyshortcuts="Control+Z Meta+Z Backspace Z"
            >
              <Undo2 aria-hidden="true" /> {t('study.undo')}
            </button>
          </div>
        )}
        {(wrong || writtenWrong) && (
          <button
            type="button"
            className="button"
            onClick={next}
            disabled={busy}
            aria-keyshortcuts="Space Enter"
          >
            {t('study.next')}
          </button>
        )}
        <p className="muted small">{t('study.shortcuts')}</p>
      </section>
    </>
  );
}
