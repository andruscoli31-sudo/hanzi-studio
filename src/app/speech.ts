// Voce sintetica del dispositivo (Web Speech API): dichiarata come sintetica, mai presentata come registrazione reale.
import { useEffect, useState } from 'react';
import type { StudySettings } from '../core/studySettings';
import {
  minSpeechMs,
  pickVoice,
  speechChunks,
  speechMethods,
  voicePlatform,
} from '../core/voices';
import type { SpeechMethod } from '../core/voices';

export function canSpeak(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    'SpeechSynthesisUtterance' in window
  );
}

/** Attesa massima dell'elenco delle voci: su molti telefoni arriva qualche istante dopo l'apertura. */
export const VOICE_WAIT_MS = 1500;

/** Se il suono non parte entro questo tempo si prova un altro modo di chiederlo. */
export const START_WAIT_MS = 3000;
/** Pausa dopo uno «stop»: senza, alcuni Android perdono la frase che segue. */
const AFTER_CANCEL_MS = 120;
/** Modo confermato dall'utente su questo dispositivo: resta qui, non va nei backup. */
const METHOD_KEY = 'hanzi-studio.voce';

/** Nome della voce scelta nelle impostazioni ('' = automatica). */
let preferred = '';
let preferredRate = 0.9;
/** Dopo un'attesa a vuoto non si aspetta più: se le voci arrivano dopo, `getVoices` le dà subito. */
let gaveUp = false;
let waiting: Promise<SpeechSynthesisVoice[]> | null = null;
/** Vero dopo il primo suono partito: da lì il browser lascia partire da soli anche i successivi. */
let unlocked = false;
/** Frasi tenute vive finché suonano: senza riferimento alcuni browser le interrompono a metà. */
const speaking = new Set<SpeechSynthesisUtterance>();
let lastCancel = 0;
/** Ogni ascolto ha un numero: gli avvisi di quelli vecchi non contano più. */
let job = 0;
let closeJob: (() => void) | null = null;
let method = readMethod();
const trace: string[] = [];

function readMethod(): SpeechMethod | null {
  try {
    const m = JSON.parse(
      localStorage.getItem(METHOD_KEY) ?? 'null',
    ) as SpeechMethod | null;
    return m &&
      typeof m.lang === 'string' &&
      (m.voice === null || typeof m.voice === 'string')
      ? { voice: m.voice, lang: m.lang }
      : null;
  } catch {
    return null;
  }
}

/** La prova guidata ha stabilito che qui la voce del dispositivo non si sente: non si propone più, si può riprovare. */
const MUTE_KEY = 'hanzi-studio.voce-muta';
let mute = ((): boolean => {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
})();

export function rememberMute(value: boolean): void {
  mute = value;
  try {
    if (value) localStorage.setItem(MUTE_KEY, '1');
    else localStorage.removeItem(MUTE_KEY);
  } catch {
    // Senza localStorage vale finché la pagina resta aperta.
  }
  window.dispatchEvent(new Event(METHOD_EVENT));
}

/** Evento della finestra: l'utente ha confermato o tolto il modo che funziona. */
const METHOD_EVENT = 'hanzi-studio-voce';

/** L'utente ha sentito la voce con questo modo (o vuole ricominciare: null). */
export function rememberMethod(m: SpeechMethod | null): void {
  if (mute) rememberMute(false);
  method = m;
  try {
    if (m) localStorage.setItem(METHOD_KEY, JSON.stringify(m));
    else localStorage.removeItem(METHOD_KEY);
  } catch {
    // Senza localStorage vale finché la pagina resta aperta.
  }
  window.dispatchEvent(new Event(METHOD_EVENT));
}

export const setPreferredVoice = (name: string): void => {
  preferred = name;
};

export const setPreferredRate = (rate: number): void => {
  preferredRate = rate;
};

export const preferredSpeechRate = (): number => preferredRate;

/** Vero se il browser lascia partire la voce senza un nuovo tocco. */
export const speechUnlocked = (): boolean =>
  unlocked ||
  (typeof navigator !== 'undefined' && navigator.userActivation?.hasBeenActive === true);

/** Safari lascia parlare da sola la pagina solo dopo una frase partita da un tocco: il primo tocco ne manda una muta. */
export function unlockOnFirstTap(): () => void {
  if (!canSpeak() || devicePlatform() !== 'ios') return () => undefined;
  const unlock = () => {
    document.removeEventListener('click', unlock, true);
    if (unlocked || window.speechSynthesis.speaking) return;
    const silent = new SpeechSynthesisUtterance(' ');
    silent.volume = 0;
    window.speechSynthesis.speak(silent);
    unlocked = true;
  };
  document.addEventListener('click', unlock, true);
  return () => document.removeEventListener('click', unlock, true);
}

export const devicePlatform = () =>
  voicePlatform(navigator.userAgent, navigator.maxTouchPoints);

/** Elenco delle voci, aspettando quelle in ritardo. Vuoto = il dispositivo non ne offre. */
export function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!canSpeak()) return Promise.resolve([]);
  const synth = window.speechSynthesis;
  const now = synth.getVoices();
  if (now.length) return Promise.resolve(now);
  if (gaveUp) return Promise.resolve([]);
  waiting ??= new Promise((resolve) => {
    const started = Date.now();
    // Non tutti i browser mandano l'evento: si guarda anche a intervalli.
    const timer = setInterval(() => {
      const list = synth.getVoices();
      if (!list.length && Date.now() - started < VOICE_WAIT_MS) return;
      clearInterval(timer);
      waiting = null;
      if (!list.length) gaveUp = true;
      resolve(list);
    }, 100);
  });
  return waiting;
}

/** Voce cinese pronta all'uso, o null se il dispositivo non ne ha. */
export async function chineseVoice(): Promise<SpeechSynthesisVoice | null> {
  return pickVoice(await loadVoices(), preferred);
}

/** Vero se l'ascolto può usare la voce sintetica: accesa nelle impostazioni e presente sul dispositivo. */
export async function spokenListeningReady(
  settings: Pick<StudySettings, 'competencies' | 'listeningVoice'>,
  asked = false,
): Promise<boolean> {
  if (!settings.listeningVoice || mute) return false;
  if (!asked && !settings.competencies.includes('listening')) return false;
  return method !== null || (await chineseVoice()) !== null;
}

export type VoiceStatus = 'loading' | 'ready' | 'missing';

/** Stato della voce cinese, aggiornato se le voci arrivano o cambiano mentre la pagina è aperta. */
export function useVoiceStatus(): VoiceStatus {
  const [status, setStatus] = useState<VoiceStatus>('loading');
  useEffect(() => {
    let alive = true;
    const check = () =>
      void chineseVoice().then((v) => {
        if (alive) setStatus(!mute && (v || method) ? 'ready' : 'missing');
      });
    check();
    if (!canSpeak()) return () => void (alive = false);
    const synth = window.speechSynthesis;
    synth.addEventListener?.('voiceschanged', check);
    // Di ritorno dalle impostazioni del telefono, dove si installa la voce.
    window.addEventListener('focus', check);
    window.addEventListener(METHOD_EVENT, check);
    return () => {
      alive = false;
      window.removeEventListener(METHOD_EVENT, check);
      synth.removeEventListener?.('voiceschanged', check);
      window.removeEventListener('focus', check);
    };
  }, []);
  return status;
}

/** Ferma solo se c'è qualcosa da fermare: uno «stop» a vuoto fa perdere la frase seguente su alcuni Android. */
function cancelBusy(): void {
  const synth = window.speechSynthesis;
  if (!synth.speaking && !synth.pending) return;
  lastCancel = Date.now();
  synth.cancel();
}

export function stopSpeaking(): void {
  if (!canSpeak()) return;
  job += 1;
  closeJob?.();
  closeJob = null;
  cancelBusy();
  speaking.clear();
}

export interface SpeakOptions {
  rate?: number;
  /** Solo questo modo, senza provarne altri (prova guidata della voce). */
  only?: SpeechMethod;
  onStart?: () => void;
  onEnd?: () => void;
  /** Il suono non è partito: `blocked` = il browser aspetta un tocco. */
  onProblem?: (kind: 'blocked' | 'failed') => void;
}

const note = (m: SpeechMethod, result: string) => {
  trace.push(`${m.voice ?? 'solo lingua'} (${m.lang}): ${result}`);
  if (trace.length > 24) trace.shift();
};

/** Modi di chiedere la voce su questo dispositivo, dal più promettente. */
export const methodsHere = (): SpeechMethod[] =>
  canSpeak() ? speechMethods(window.speechSynthesis.getVoices(), preferred, method) : [];

/**
 * Legge il testo cinese con la voce del dispositivo. Va chiamata subito dentro il tocco: dopo un'attesa
 * alcuni telefoni bloccano il suono. Se la voce non parte prova da sola gli altri modi, e solo alla fine
 * segnala il problema. Falso = il dispositivo non la offre.
 */
export function speakSynthetic(text: string, options: SpeakOptions = {}): boolean {
  if (!canSpeak()) return false;
  const chunks = speechChunks(text);
  if (!chunks.length) return false;
  stopSpeaking();
  const mine = job;
  closeJob = () => options.onEnd?.();
  const synth = window.speechSynthesis;
  // Dopo essere stata in secondo piano la voce di Chrome può restare in pausa.
  if (synth.paused) synth.resume();
  const methods = options.only ? [options.only] : methodsHere();
  let started = false;

  const finish = (problem?: 'blocked' | 'failed') => {
    if (mine !== job) return;
    closeJob = null;
    speaking.clear();
    options.onEnd?.();
    if (problem) options.onProblem?.(problem);
  };

  const say = (chunk: number, attempt: number) => {
    if (mine !== job) return;
    const m = methods[attempt];
    const utterance = new SpeechSynthesisUtterance(chunks[chunk]);
    const voice = m.voice && synth.getVoices().find((v) => v.name === m.voice);
    if (voice) utterance.voice = voice;
    utterance.lang = m.lang;
    utterance.rate = options.rate ?? preferredRate;
    const askedAt = Date.now();
    let settled = false;
    const live = () => mine === job && !settled;
    const next = (result: string) => {
      settled = true;
      clearTimeout(timer);
      note(m, result);
      // A metà di un testo non si ricomincia da capo con un'altra voce.
      if (started || attempt + 1 >= methods.length) return finish('failed');
      cancelBusy();
      setTimeout(() => say(chunk, attempt + 1), AFTER_CANCEL_MS);
    };
    const begin = () => {
      clearTimeout(timer);
      unlocked = true;
      if (started) return;
      started = true;
      // Il modo che parte diventa il primo da provare finché la pagina resta aperta.
      if (attempt > 0) method = m;
      note(m, 'partita');
      options.onStart?.();
    };
    const timer = setTimeout(() => {
      if (!live()) return;
      // Qualche telefono suona senza avvisare che ha cominciato.
      if (synth.speaking) begin();
      else next('nessun suono');
    }, START_WAIT_MS);
    utterance.onstart = () => {
      if (live()) begin();
    };
    utterance.onend = () => {
      if (!live()) return;
      const ms = Date.now() - askedAt;
      // Android dice «finito» anche quando la voce cinese non è scaricata e non si è sentito nulla.
      if (chunk === 0 && ms < minSpeechMs(chunks[chunk], utterance.rate)) {
        started = false;
        return next(`finita subito, muta (${ms} ms)`);
      }
      begin();
      note(m, `finita dopo ${ms} ms`);
      settled = true;
      if (chunk + 1 < chunks.length) say(chunk + 1, attempt);
      else finish();
    };
    utterance.onerror = (e) => {
      if (!live()) return;
      if (e.error === 'not-allowed') {
        settled = true;
        clearTimeout(timer);
        note(m, e.error);
        finish('blocked');
      } else next(e.error);
    };
    speaking.add(utterance);
    synth.speak(utterance);
  };

  const wait = lastCancel + AFTER_CANCEL_MS - Date.now();
  if (wait > 0) setTimeout(() => say(0, 0), wait);
  else say(0, 0);
  return true;
}

/** Risposte alle prove di confronto (suono semplice, voce italiana), per i dettagli da copiare. */
const comparisons = new Map<string, boolean>();
export const noteComparison = (what: string, heard: boolean): void => {
  comparisons.set(what, heard);
};

/** Voce italiana, solo per confronto: se si sente, il motore vocale funziona e manca la voce cinese. */
export function speakItalianSample(): void {
  if (!canSpeak()) return;
  stopSpeaking();
  const u = new SpeechSynthesisUtterance('Ciao, questa è la voce italiana.');
  u.lang = 'it-IT';
  const done = () => speaking.delete(u);
  u.onend = done;
  u.onerror = done;
  speaking.add(u);
  setTimeout(() => window.speechSynthesis.speak(u), AFTER_CANCEL_MS);
}

/** Dettagli per capire un problema: solo dati della voce, li copia l'utente se vuole. */
export function voiceReport(): string {
  const voices = canSpeak() ? window.speechSynthesis.getVoices() : [];
  const chinese = voices.filter((v) => /^(zh|cmn|yue)/i.test(v.lang));
  return [
    `Browser: ${navigator.userAgent}`,
    `Sintesi vocale: ${canSpeak() ? 'presente' : 'assente'}`,
    `Voci: ${voices.length}, cinesi: ${chinese.length}`,
    ...chinese.map(
      (v) =>
        `- ${v.name} | ${v.lang} | ${v.localService ? 'sul dispositivo' : 'in rete'}`,
    ),
    `Scelta: ${preferred || 'automatica'}; confermata: ${method ? `${method.voice ?? 'solo lingua'} (${method.lang})` : 'no'}`,
    ...[...comparisons].map(
      ([k, heard]) => `${k}: ${heard ? 'si sente' : 'non si sente'}`,
    ),
    'Tentativi:',
    ...(trace.length ? trace.map((x) => `- ${x}`) : ['- nessuno']),
  ].join('\n');
}
