// Suoni d'interfaccia sintetizzati con Web Audio: nessun file, nessuna rete, funzionano offline.
export type UiSound = 'open' | 'click' | 'back' | 'pair' | 'correct' | 'wrong';

export const UI_SOUNDS_KEY = 'hanzi.uiSounds';

interface Tone {
  freq: number;
  start: number; // secondi dall'inizio
  dur: number;
  gain: number;
  type?: OscillatorType;
}

// Morbidi: sinusoidi con attacco e rilascio lenti, poche armoniche, volume basso.
const RECIPES: Record<UiSound, Tone[]> = {
  open: [
    { freq: 392, start: 0, dur: 0.6, gain: 0.05 },
    { freq: 523.25, start: 0.12, dur: 0.7, gain: 0.05 },
    { freq: 659.25, start: 0.26, dur: 0.9, gain: 0.04 },
  ],
  click: [{ freq: 880, start: 0, dur: 0.08, gain: 0.035 }],
  back: [{ freq: 520, start: 0, dur: 0.12, gain: 0.035 }],
  pair: [
    { freq: 659.25, start: 0, dur: 0.18, gain: 0.04 },
    { freq: 987.77, start: 0.07, dur: 0.22, gain: 0.035 },
  ],
  correct: [
    { freq: 523.25, start: 0, dur: 0.25, gain: 0.05 },
    { freq: 659.25, start: 0.1, dur: 0.25, gain: 0.05 },
    { freq: 783.99, start: 0.2, dur: 0.4, gain: 0.05 },
  ],
  wrong: [
    { freq: 233.08, start: 0, dur: 0.3, gain: 0.05, type: 'triangle' },
    { freq: 207.65, start: 0.15, dur: 0.4, gain: 0.04, type: 'triangle' },
  ],
};

export function readUiSoundsEnabled(): boolean {
  try {
    return localStorage.getItem(UI_SOUNDS_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function saveUiSoundsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(UI_SOUNDS_KEY, enabled ? 'on' : 'off');
  } catch {
    /* ignorato */
  }
}

type Ctx = AudioContext;
let ctx: Ctx | null = null;

function context(): Ctx | null {
  if (ctx) return ctx;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor();
  return ctx;
}

// Più forte dei suoni d'interfaccia: serve a capire se il volume è alzato.
const TEST_TONES: Tone[] = [0, 0.4, 0.8].map((start) => ({
  freq: 660,
  start,
  dur: 0.35,
  gain: 0.4,
}));

/** Tre note di prova, anche se i suoni d'interfaccia sono spenti. */
export const playTestTones = (): void => playTones(TEST_TONES);

/** Riproduce un suono se l'utente li ha attivati; ignora silenziosamente gli errori. */
export function playUiSound(name: UiSound): void {
  if (readUiSoundsEnabled()) playTones(RECIPES[name]);
}

function playTones(tones: Tone[]): void {
  try {
    const c = context();
    if (!c) return;
    if (c.state === 'suspended') void c.resume();
    const t0 = c.currentTime;
    for (const tone of tones) {
      const osc = c.createOscillator();
      const env = c.createGain();
      osc.type = tone.type ?? 'sine';
      osc.frequency.value = tone.freq;
      const start = t0 + tone.start;
      const end = start + tone.dur;
      env.gain.setValueAtTime(0.0001, start);
      env.gain.exponentialRampToValueAtTime(
        tone.gain,
        start + Math.min(0.03, tone.dur / 3),
      );
      env.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(env).connect(c.destination);
      osc.start(start);
      osc.stop(end + 0.02);
    }
  } catch {
    /* audio non disponibile: nessun effetto */
  }
}
