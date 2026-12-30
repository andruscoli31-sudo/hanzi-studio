// Fascia d'acqua in cima alla Home: la mascotte nel suo stagno, il saldo e la strada per entrarci. Saluta alla prima apertura del giorno e festeggia gli obiettivi.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { dayKey } from '../../core/day';
import { playUiSound } from '../../core/uiSounds';
import type { PondState } from '../../data/pond';
import { Balance } from './Balance';
import { CeremonyGate } from './CeremonyGate';
import { Coins } from './Coins';
import { LegendGate } from './LegendGate';
import { Mascot } from './Mascot';
import { pickPhrase, timeGreeting } from './phrases';
import { PondScene } from './PondScene';
import { onSettled } from './settling';
import { SpeechBubble } from './SpeechBubble';
import { jump, useSpeech } from './speech';
import { useMascotOn, usePond } from './usePond';

/** Solo su questo dispositivo: dice se oggi la mascotte ha già salutato. */
const GREETED_KEY = 'hanzi.pond.greeted';

function greetedToday(day: string): boolean {
  try {
    return localStorage.getItem(GREETED_KEY) === day;
  } catch {
    return true;
  }
}
function markGreeted(day: string): void {
  try {
    localStorage.setItem(GREETED_KEY, day);
  } catch {
    /* senza memoria saluta la prossima volta */
  }
}

export function HomePond() {
  const on = useMascotOn();
  const pond = usePond();
  if (!on) return null;
  if (!pond) return <LegendGate />;
  return (
    <>
      <Band pond={pond} />
      <CeremonyGate pond={pond} />
    </>
  );
}

function Band({ pond }: { pond: PondState }) {
  const { t } = useTranslation();
  const { current, progress, look, balance } = pond;
  const [greeting] = useState(() => {
    const now = new Date();
    if (greetedToday(dayKey(now))) return null;
    // Un giorno il saluto dell'ora, un altro una frase qualsiasi.
    return now.getDate() % 2 ? timeGreeting(now.getHours()) : pickPhrase('greet');
  });
  const { phrase, n, speak } = useSpeech(greeting, 5200);
  const [coins, setCoins] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => markGreeted(dayKey(new Date())), []);
  useEffect(() => {
    if (n > 0) jump(ref.current, 30);
  }, [n]);
  useEffect(
    () =>
      onSettled((s) => {
        const gained = s.moves.reduce((sum, m) => sum + Math.max(0, m.amount), 0);
        if (!gained) return;
        setCoins(gained);
        speak('goal');
        playUiSound('correct');
      }),
    [speak],
  );
  return (
    <div className="home-pond" data-testid="home-pond">
      <PondScene look={look} className="home-pond__scene" />
      <div className="home-pond__mascot">
        <Mascot ref={ref} form={progress.form} look={look} scale={progress.scale} />
      </div>
      <Link
        to="/stagno"
        className="home-pond__open"
        aria-label={t('pond.open', { name: current.name })}
      />
      <Balance value={balance} />
      <div className="home-pond__says" role="status">
        {phrase && <SpeechBubble phrase={phrase} />}
      </div>
      <div role="status">
        {phrase && coins > 0 && (
          <span className="home-pond__coins" data-testid="coins-gained">
            <Coins value={coins} plus size={22} />
          </span>
        )}
      </div>
    </div>
  );
}
