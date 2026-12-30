// Pagina della sessione di ripasso: legge i dati, costruisce la coda, crea la sessione e avvia l'esercizio.
import { buildMatchingQueue, buildSessionQueue } from '../../core/sessionQueue';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { RotateCcw } from 'lucide-react';
import { useData } from '../../app/DataContext';
import { listeningSources } from '../../app/wordRecordings';
import { loadStudySettings } from '../../app/useStudySettings';
import { COMPETENCIES } from '../../core/model';
import type { Competency, SessionMode, StudySession } from '../../core/model';
import { buildExtraQueue } from '../../core/studyQueue';
import type { QueueItem, SessionPlan, StudyData } from '../../core/studyQueue';
import type { StudySettings } from '../../core/studySettings';
import {
  SETTING_TUTOR_MOMENT,
  isStarted,
  pendingToday,
  readTutorMoment,
} from '../../core/activities';
import type { TutorMoment } from '../../core/activities';
import { dayKey } from '../../core/day';
import type { ArchiveRepository } from '../../data/repository';
import { SessionActivity } from '../activities/SessionActivity';
import { SessionDive } from '../pond/SessionPond';
import { EmptyScene } from '../../app/Quiet';
import { StudyRunner } from './StudyRunner';
import { takeSessionPoint } from './resumeSession';
import type { SessionPoint } from './resumeSession';
import {
  listParam,
  parseHskList,
  parseModeList,
  parseStateList,
  scopeStudyData,
  toggleValue,
} from '../../core/studyScope';
import type {
  HskChip,
  HskSel,
  ModeSel,
  StateChip,
  StateSel,
} from '../../core/studyScope';

type Boot =
  | {
      kind: 'empty';
      plan: SessionPlan | null;
      extraLimitReached?: boolean;
      tutor?: SessionTutor | null;
    }
  | {
      kind: 'ready';
      session: StudySession;
      queue: QueueItem[];
      data: StudyData;
      settings: StudySettings;
      resumed?: SessionPoint;
      tutor?: SessionTutor | null;
    }
  | { kind: 'error'; message: string };

/** Contenuto dell'AI da proporre in questa sessione, e quando. */
interface SessionTutor {
  id: string;
  moment: TutorMoment;
}

/** Il prossimo contenuto di oggi. Uno già iniziato si riprende subito, qualunque sia il momento scelto. */
async function tutorForSession(repo: ArchiveRepository): Promise<SessionTutor | null> {
  const today = dayKey(new Date());
  const next = pendingToday(await repo.listActivities(), today).find(
    (r) => r.progress?.laterOn !== today,
  );
  if (!next) return null;
  return {
    id: next.activity.id,
    moment: isStarted(next.progress)
      ? 'start'
      : readTutorMoment(await repo.getSetting(SETTING_TUTOR_MOMENT)),
  };
}

/** Segna una misura nel pannello prestazioni del browser (non cambia nulla per l'utente). */
function measure(name: string, start: number): number {
  const ms = performance.now() - start;
  try {
    performance.measure(name, { start, duration: ms });
  } catch {
    /* la misura è facoltativa */
  }
  return ms;
}

/** Numero positivo nell'indirizzo, altrimenti 0. */
const countParam = (value: string | null): number => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 && n <= 500 ? n : 0;
};

export function StudySessionPage() {
  const [run, setRun] = useState(0);
  // La sezione aperta dei filtri sta qui, fuori dalla sessione: cambiare filtro la ricostruisce ma la riga resta aperta.
  const [openScope, setOpenScope] = useState<ScopeSection | null>(null);
  const [params] = useSearchParams();
  // Ogni cambio di filtro ricostruisce la sessione: la coda dipende dai filtri.
  const filterKey = ['modo', 'hsk', 'estato', 'c', 'cat', 'nuovi', 'oltre', 'max', 'giri']
    .map((k) => `${k}=${params.get(k) ?? ''}`)
    .join('&');
  return (
    <>
      <SessionDive />
      <SessionLoader
        key={`${run}|${filterKey}`}
        onRestart={() => setRun((r) => r + 1)}
        openScope={openScope}
        onOpenScope={setOpenScope}
      />
    </>
  );
}

function SessionLoader({
  onRestart,
  openScope,
  onOpenScope,
}: {
  onRestart: () => void;
  openScope: ScopeSection | null;
  onOpenScope: (s: ScopeSection | null) => void;
}) {
  const { t } = useTranslation();
  const { repo } = useData();
  const [params, setParams] = useSearchParams();
  const [boot, setBoot] = useState<Boot | null>(null);
  /** Contenuto del giorno concluso o rimandato in questa sessione. */
  const [tutorDone, setTutorDone] = useState(false);
  // La stessa preparazione serve ai due avvii del controllo rigoroso di React: una sola sessione creata.
  const pending = useRef<Promise<Boot> | null>(null);

  const modeParam = params.get('modo');
  const mode: SessionMode =
    modeParam === 'allenamento' ? 'train' : modeParam === 'extra' ? 'extra' : 'today';
  const categoryId = params.get('cat');
  const includeNew = params.get('nuovi') !== '0';
  /** «Continua lo stesso»: per questa sessione il tetto dei ripassi non vale. */
  const beyond = params.get('oltre') === '1';
  /** Dagli obiettivi del giorno: solo le carte che mancano, oppure soli giri di accoppiamento. */
  const maxCards = countParam(params.get('max'));
  const onlyRounds = countParam(params.get('giri'));
  const scope = {
    hsk: parseHskList(params.get('hsk')),
    state: parseStateList(params.get('estato')),
    mode: parseModeList(params.get('c')),
  };

  useEffect(() => {
    pending.current ??= (async (): Promise<Boot> => {
      try {
        const settings = await loadStudySettings(repo);
        // La modalità scelta vale in tutte le sessioni; senza scelta valgono le impostazioni.
        const enabled: Competency[] = scope.mode.length
          ? scope.mode
          : settings.competencies;
        const t0 = performance.now();
        const stored = await repo.loadStudyData();
        const loaded = {
          ...stored,
          ...(await listeningSources(
            stored.lemmas,
            settings,
            enabled.includes('listening'),
          )),
        };
        measure('hanzi:study-load', t0);
        // I filtri a chip restringono i dati prima della coda; le risposte restano intere.
        const data = {
          ...scopeStudyData(loaded, { hsk: scope.hsk, state: scope.state }),
          archive: loaded.lemmas,
        };
        // Di ritorno da Interactive: stessa sessione, dalla stessa carta.
        const point =
          params.get('riprendi') === '1' ? takeSessionPoint(data.lemmas) : null;
        if (point)
          return {
            kind: 'ready',
            session: point.session,
            queue: point.queue,
            data,
            settings,
            resumed: point,
          };
        if (mode === 'extra') {
          // Ripasso infinito: carte non scadute, nel limite giornaliero delle revisioni extra.
          const left = Math.max(0, settings.extraPerDay - (await repo.countExtraToday()));
          const extraPlan = buildExtraQueue(
            data,
            {
              now: new Date(),
              sessionMinutes: settings.sessionMinutes,
              enabled: enabled.length ? enabled : settings.competencies,
            },
            left,
          );
          if (!extraPlan.items.length)
            return { kind: 'empty', plan: null, extraLimitReached: left === 0 };
          const session = await repo.startSession('extra', extraPlan.items.length);
          return { kind: 'ready', session, queue: extraPlan.items, data, settings };
        }
        if (onlyRounds) {
          const rounds = buildMatchingQueue(data, onlyRounds);
          if (!rounds.length) return { kind: 'empty', plan: null };
          const session = await repo.startSession('train', rounds.length);
          return { kind: 'ready', session, queue: rounds, data, settings };
        }
        const t1 = performance.now();
        const { plan, queue: full } = buildSessionQueue(data, {
          now: new Date(),
          newPerDay: settings.newCardsPerDay,
          // Il tetto vale per la sessione di oggi; in Allenamento sceglie lo studente.
          reviewsPerDay: mode === 'today' && !beyond ? settings.reviewsPerDay : 0,
          // Al primo avvio una parola alla volta: l'accoppiamento chiede parole mai viste tutte insieme.
          matching: settings.matching && params.get('primo') !== '1' && !maxCards,
          sessionMinutes: settings.sessionMinutes,
          enabled: enabled.length ? enabled : settings.competencies,
          includeNew,
          categoryId,
        });
        measure('hanzi:queue-build', t1);
        const queue = maxCards ? full.slice(0, maxCards) : full;
        // Il contenuto del giorno entra solo nella sessione di oggi senza filtri.
        const plain =
          mode === 'today' &&
          !categoryId &&
          !scope.hsk.length &&
          !scope.state.length &&
          !scope.mode.length;
        const tutor = plain ? await tutorForSession(repo) : null;
        if (!plan.items.length) return { kind: 'empty', plan, tutor };
        const session = await repo.startSession(mode, queue.length);
        return { kind: 'ready', session, queue, data, settings, tutor };
      } catch (e) {
        return { kind: 'error', message: e instanceof Error ? e.message : String(e) };
      }
    })();
    let alive = true;
    void pending.current.then((b) => {
      if (alive) setBoot(b);
    });
    return () => {
      alive = false;
    };
    // I filtri cambiano la sessione: la ricostruzione avviene con una nuova chiave (vedi StudySessionPage).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, mode, categoryId, includeNew, beyond, maxCards, onlyRounds]);

  /** Imposta la lista di una sezione nell'URL (vuota = tolto). */
  const setList = (key: 'hsk' | 'estato' | 'c', values: readonly (string | number)[]) => {
    const next = new URLSearchParams(params);
    const value = listParam(values);
    if (value === null) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };
  const resetFilters = () => {
    const next = new URLSearchParams(params);
    next.delete('hsk');
    next.delete('estato');
    next.delete('c');
    setParams(next, { replace: true });
  };
  const filterBar = (
    <ScopeChips
      open={openScope}
      onOpen={onOpenScope}
      hsk={scope.hsk}
      state={scope.state}
      mode={scope.mode}
      onHsk={(v) => setList('hsk', toggleValue(scope.hsk, v))}
      onState={(v) => setList('estato', toggleValue(scope.state, v))}
      onMode={(v) => setList('c', toggleValue(scope.mode, v))}
      onClear={(key) => setList(key, [])}
      onReset={resetFilters}
    />
  );
  if (!boot) return <p>{t('study.preparing')}</p>;
  if (boot.kind === 'error') {
    return (
      <section>
        <h1>{t('study.title')}</h1>
        <p role="alert">{t('study.errorStart', { message: boot.message })}</p>
        <Link to="/">{t('study.summary.back')}</Link>
      </section>
    );
  }
  const tutor = boot.tutor && !tutorDone ? boot.tutor : null;
  const activity = (cards: boolean, done: () => void) =>
    tutor && <SessionActivity id={tutor.id} cards={cards} onDone={done} />;
  if (tutor && (boot.kind === 'empty' || tutor.moment === 'start'))
    return activity(boot.kind === 'ready', () => setTutorDone(true));
  if (boot.kind === 'empty') {
    // La sessione è vuota solo perché il tetto del giorno è raggiunto: si può andare oltre.
    const held = (boot.plan?.heldBack ?? 0) > 0;
    const onward = new URLSearchParams(params);
    onward.set('oltre', '1');
    return (
      <section>
        {filterBar}
        <h1>
          {t(
            mode === 'extra'
              ? 'extra.empty.title'
              : held
                ? 'study.limit.title'
                : 'study.empty.title',
          )}
        </h1>
        <div className="card">
          <EmptyScene>
            <p>
              {mode !== 'extra'
                ? held
                  ? t('study.limit.text')
                  : t('study.empty.text')
                : boot.extraLimitReached
                  ? t('extra.empty.limit')
                  : t('extra.empty.text')}
            </p>
          </EmptyScene>
          <div className="toolbar">
            <Link className="button" to="/">
              {t('study.summary.back')}
            </Link>
            {held ? (
              <Link className="button button--secondary" to={`?${onward.toString()}`}>
                {t('study.limit.go')}
              </Link>
            ) : (
              <Link className="button button--secondary" to="/archivio">
                {t('study.empty.archive')}
              </Link>
            )}
          </div>
        </div>
      </section>
    );
  }
  return (
    <StudyRunner
      key={boot.session.id}
      header={params.get('primo') === '1' ? null : filterBar}
      firstTime={params.get('primo') === '1'}
      repo={repo}
      data={boot.data}
      settings={boot.settings}
      session={boot.session}
      initialQueue={boot.queue}
      onRestart={onRestart}
      resumed={boot.resumed ?? null}
      interlude={
        tutor && {
          atEnd: tutor.moment === 'end',
          render: (cards) => activity(cards, () => setTutorDone(true)),
        }
      }
      extra={mode === 'extra' ? { updatesState: boot.settings.extraUpdatesState } : null}
    />
  );
}

/** Filtri della sessione: tre sezioni colorate (HSK, stato, modalità), ciascuna a scelta multipla; il tondo ripristina tutto. */
type ScopeSection = 'hsk' | 'state' | 'mode';

function ScopeChips({
  open,
  onOpen,
  hsk,
  state,
  mode,
  onHsk,
  onState,
  onMode,
  onClear,
  onReset,
}: {
  open: ScopeSection | null;
  onOpen: (s: ScopeSection | null) => void;
  hsk: HskSel;
  state: StateSel;
  mode: ModeSel;
  onHsk: (v: HskChip) => void;
  onState: (v: StateChip) => void;
  onMode: (v: Competency) => void;
  onClear: (key: 'hsk' | 'estato' | 'c') => void;
  onReset: () => void;
}) {
  const { t } = useTranslation();
  const hskOptions: HskChip[] = [1, 2, 3, 4, 5, 6, 'band'];
  const stateOptions: StateChip[] = ['new', 'learning', 'known'];
  const hskLabel = (v: HskChip) => (v === 'band' ? t('hsk.band') : `HSK ${v}`);
  const stateLabel = (v: StateChip) => t(`study.chips.state_${v}`);
  const modeLabel = (v: Competency) => t(`study.competency.${v}`);
  const anyActive = hsk.length + state.length + mode.length > 0;
  const summary: Record<ScopeSection, string> = {
    hsk: hsk.length ? hsk.map(hskLabel).join(' + ') : t('study.chips.all'),
    state: state.length ? state.map(stateLabel).join(' + ') : t('study.chips.all'),
    mode: mode.length ? mode.map(modeLabel).join(' + ') : t('study.chips.all'),
  };
  const sections: { key: ScopeSection; label: string; tone: string; count: number }[] = [
    { key: 'hsk', label: t('study.chips.hsk'), tone: 'dict', count: hsk.length },
    { key: 'state', label: t('study.chips.state'), tone: 'stats', count: state.length },
    { key: 'mode', label: t('study.chips.mode'), tone: 'train', count: mode.length },
  ];
  const clearKey: Record<ScopeSection, 'hsk' | 'estato' | 'c'> = {
    hsk: 'hsk',
    state: 'estato',
    mode: 'c',
  };
  return (
    <div className="scope">
      <div className="scope__bar">
        <div className="scope__pills" role="group" aria-label={t('study.chips.filters')}>
          {sections.map((sec) => (
            <button
              key={sec.key}
              type="button"
              className={`scope__pill scope__pill--${sec.tone}`}
              aria-expanded={open === sec.key}
              aria-pressed={sec.count > 0}
              onClick={() => onOpen(open === sec.key ? null : sec.key)}
            >
              <span>{sec.label}</span>
              <small>{summary[sec.key]}</small>
            </button>
          ))}
        </div>
        <button
          type="button"
          className="scope__reset"
          onClick={onReset}
          disabled={!anyActive}
          aria-label={t('study.chips.reset')}
          title={t('study.chips.reset')}
        >
          <RotateCcw aria-hidden="true" size={18} />
        </button>
      </div>
      {open && (
        <div
          className={`scope__sub scope__sub--${open === 'hsk' ? 'dict' : open === 'state' ? 'stats' : 'train'}`}
          role="group"
          aria-label={sections.find((x) => x.key === open)?.label}
        >
          <button
            type="button"
            className="scope__opt"
            aria-pressed={
              open === 'hsk'
                ? !hsk.length
                : open === 'state'
                  ? !state.length
                  : !mode.length
            }
            onClick={() => onClear(clearKey[open])}
          >
            {t('study.chips.all')}
          </button>
          {open === 'hsk' &&
            hskOptions.map((v) => (
              <button
                key={String(v)}
                type="button"
                className="scope__opt"
                aria-pressed={hsk.includes(v)}
                onClick={() => onHsk(v)}
              >
                {hskLabel(v)}
              </button>
            ))}
          {open === 'state' &&
            stateOptions.map((v) => (
              <button
                key={v}
                type="button"
                className="scope__opt"
                aria-pressed={state.includes(v)}
                onClick={() => onState(v)}
              >
                {stateLabel(v)}
              </button>
            ))}
          {open === 'mode' &&
            COMPETENCIES.map((v) => (
              <button
                key={v}
                type="button"
                className={`scope__opt scope__opt--${v}`}
                aria-pressed={mode.includes(v)}
                onClick={() => onMode(v)}
              >
                {modeLabel(v)}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
