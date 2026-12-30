// La mascotte nella sessione: il tuffo all'inizio (sopra l'intestazione, mai sopra la carta) e la festa alla fine, con le monete guadagnate.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useData } from '../../app/DataContext';
import type { PondState, Settled } from '../../data/pond';
import { CeremonyGate } from './CeremonyGate';
import { Coins } from './Coins';
import { Mascot, MascotIcon } from './Mascot';
import { PearlBar } from './PearlBar';
import { addSettled, onSettled, settlePond } from './settling';
import { SpeechBubble } from './SpeechBubble';
import { jump, stillMascot, useSpeech } from './speech';
import { pickPhrase } from './phrases';
import { useMascotOn, usePond } from './usePond';

/** Durata massima del tuffo; la carta è già lì sotto, pronta. */
const DIVE_MS = 600;

export function SessionDive() {
  const on = useMascotOn();
  const pond = usePond();
  const [over, setOver] = useState(stillMascot);
  const ready = !!on && !!pond;
  useEffect(() => {
    if (!ready || over) return;
    const timer = window.setTimeout(() => setOver(true), DIVE_MS);
    return () => window.clearTimeout(timer);
  }, [ready, over]);
  if (!ready || over) return null;
  return (
    <div className="session-dive" aria-hidden="true">
      <MascotIcon form={pond.progress.form} look={pond.look} />
      <span />
    </div>
  );
}

/** Fine sessione. Anche con la mascotte spenta obiettivi e monete si segnano, in silenzio. */
export function SessionFinish() {
  const { repo } = useData();
  const on = useMascotOn();
  const pond = usePond();
  const [settled, setSettled] = useState<Settled | null>(null);
  useEffect(() => {
    const stopListening = onSettled((s) => setSettled((old) => addSettled(old, s)));
    let timer = 0;
    const settle = () => {
      window.clearTimeout(timer);
      // L'ultima risposta può essere ancora in scrittura: si ricontrolla a ogni cambiamento.
      timer = window.setTimeout(() => {
        settlePond({ repo }).catch((e: unknown) =>
          console.warn('Obiettivi e monete non aggiornati', e),
        );
      }, 250);
    };
    settle();
    const stopRepo = repo.subscribe(settle);
    return () => {
      stopListening();
      stopRepo();
      window.clearTimeout(timer);
    };
  }, [repo]);
  if (!on || !pond) return null;
  return (
    <>
      <Party pond={pond} settled={settled} />
      <CeremonyGate pond={pond} />
    </>
  );
}

function Party({ pond, settled }: { pond: PondState; settled: Settled | null }) {
  const { t } = useTranslation();
  const { progress, look, current } = pond;
  const [phrase] = useState(() => pickPhrase('finish'));
  const { n, speak } = useSpeech();
  const ref = useRef<HTMLDivElement>(null);
  const gained = (settled?.moves ?? []).filter((m) => m.amount > 0);
  const total = gained.reduce((sum, m) => sum + m.amount, 0);
  useEffect(() => {
    if (total) speak('goal');
  }, [total, speak]);
  useEffect(() => {
    jump(ref.current, 14);
  }, [n]);
  return (
    <section className="session-pond" data-testid="session-pond">
      <div className="session-pond__water">
        <div className="session-pond__mascot">
          <Mascot ref={ref} form={progress.form} look={look} scale={progress.scale} />
        </div>
        <SpeechBubble phrase={phrase} />
      </div>
      <div className="session-pond__text">
        {gained.length > 0 && (
          <ul className="session-pond__coins" data-testid="session-coins">
            {gained.map((m) => (
              <li key={m.id}>
                <span>{t(`pond.purse.rule.${m.kind}`)}</span>
                <Coins value={m.amount} plus />
              </li>
            ))}
          </ul>
        )}
        <p>
          {progress.next && progress.missing > 0
            ? t('pond.carp.missing', {
                count: progress.missing,
                form: t(`pond.form.${progress.next}`),
              })
            : t(progress.form === 'gold' ? 'pond.carp.arrivedGold' : 'pond.carp.arrived')}
        </p>
        <PearlBar pearls={progress.pearls} />
        <Link to="/stagno">{t('pond.open', { name: current.name })}</Link>
      </div>
    </section>
  );
}
