// Pagina della sessione di ripasso: legge i dati, costruisce la coda, crea la sessione e avvia l'esercizio.
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useData } from '../../app/DataContext';
import { isChineseVoiceAvailable } from '../../app/speech';
import { loadStudySettings } from '../../app/useStudySettings';
import { COMPETENCIES } from '../../core/model';
import type { Competency, SessionMode, StudySession } from '../../core/model';
import { buildExtraQueue, buildSessionPlan } from '../../core/studyQueue';
import type { QueueItem, SessionPlan, StudyData } from '../../core/studyQueue';
import type { StudySettings } from '../../core/studySettings';
import { StudyRunner } from './StudyRunner';

type Boot =
  | { kind: 'empty'; plan: SessionPlan | null; extraLimitReached?: boolean }
  | {
      kind: 'ready';
      session: StudySession;
      queue: QueueItem[];
      data: StudyData;
      settings: StudySettings;
    }
  | { kind: 'error'; message: string };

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

export function StudySessionPage() {
  const [run, setRun] = useState(0);
  return <SessionLoader key={run} onRestart={() => setRun((r) => r + 1)} />;
}

function SessionLoader({ onRestart }: { onRestart: () => void }) {
  const { t } = useTranslation();
  const { repo } = useData();
  const [params] = useSearchParams();
  const [boot, setBoot] = useState<Boot | null>(null);
  // La stessa preparazione serve ai due avvii del controllo rigoroso di React: una sola sessione creata.
  const pending = useRef<Promise<Boot> | null>(null);

  const modeParam = params.get('modo');
  const mode: SessionMode =
    modeParam === 'allenamento' ? 'train' : modeParam === 'extra' ? 'extra' : 'today';
  const competenciesParam = params.get('c');
  const categoryId = params.get('cat');
  const includeNew = params.get('nuovi') !== '0';

  useEffect(() => {
    pending.current ??= (async (): Promise<Boot> => {
      try {
        const settings = await loadStudySettings(repo);
        const enabled: Competency[] =
          mode === 'train' && competenciesParam
            ? COMPETENCIES.filter((c) => competenciesParam.split(',').includes(c))
            : settings.competencies;
        const t0 = performance.now();
        const [data, speechAvailable] = await Promise.all([
          repo.loadStudyData(),
          enabled.includes('listening')
            ? isChineseVoiceAvailable()
            : Promise.resolve(false),
        ]);
        measure('hanzi:study-load', t0);
        if (mode === 'extra') {
          // Ripasso infinito: carte non scadute, nel limite giornaliero delle revisioni extra.
          const left = Math.max(0, settings.extraPerDay - (await repo.countExtraToday()));
          const extraPlan = buildExtraQueue(
            data,
            {
              now: new Date(),
              sessionMinutes: settings.sessionMinutes,
              enabled: enabled.length ? enabled : settings.competencies,
              speechAvailable,
            },
            left,
          );
          if (!extraPlan.items.length)
            return { kind: 'empty', plan: null, extraLimitReached: left === 0 };
          const session = await repo.startSession('extra', extraPlan.items.length);
          return { kind: 'ready', session, queue: extraPlan.items, data, settings };
        }
        const t1 = performance.now();
        const plan = buildSessionPlan(data, {
          now: new Date(),
          newPerDay: settings.newCardsPerDay,
          sessionMinutes: settings.sessionMinutes,
          enabled: enabled.length ? enabled : settings.competencies,
          speechAvailable,
          includeNew,
          categoryId,
        });
        measure('hanzi:queue-build', t1);
        if (!plan.items.length) return { kind: 'empty', plan };
        const session = await repo.startSession(mode, plan.items.length);
        return { kind: 'ready', session, queue: plan.items, data, settings };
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
  }, [repo, mode, competenciesParam, categoryId, includeNew]);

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
  if (boot.kind === 'empty') {
    return (
      <section>
        <h1>{t(mode === 'extra' ? 'extra.empty.title' : 'study.empty.title')}</h1>
        <div className="card">
          <p>
            {mode !== 'extra'
              ? t('study.empty.text')
              : boot.extraLimitReached
                ? t('extra.empty.limit')
                : t('extra.empty.text')}
          </p>
          <div className="toolbar">
            <Link className="button" to="/">
              {t('study.summary.back')}
            </Link>
            <Link className="button button--secondary" to="/archivio">
              {t('study.empty.archive')}
            </Link>
          </div>
        </div>
      </section>
    );
  }
  return (
    <StudyRunner
      repo={repo}
      data={boot.data}
      settings={boot.settings}
      session={boot.session}
      initialQueue={boot.queue}
      onRestart={onRestart}
      extra={mode === 'extra' ? { updatesState: boot.settings.extraUpdatesState } : null}
    />
  );
}
