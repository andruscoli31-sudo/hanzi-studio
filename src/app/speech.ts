// Voce sintetica del dispositivo (Web Speech API): dichiarata come sintetica, mai presentata come registrazione reale.
import { useEffect, useState } from 'react';
import type { StudySettings } from '../core/studySettings';
import { pickVoice } from '../core/voices';

export function canSpeak(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    'SpeechSynthesisUtterance' in window
  );
}

/** Attesa massima dell'elenco delle voci: su molti telefoni arriva qualche istante dopo l'apertura. */
export const VOICE_WAIT_MS = 1500;

/** Nome della voce scelta nelle impostazioni ('' = automatica). */
let preferred = '';
/** Dopo un'attesa a vuoto non si aspetta più: se le voci arrivano dopo, `getVoices` le dà subito. */
let gaveUp = false;
let waiting: Promise<SpeechSynthesisVoice[]> | null = null;
/** Vero dopo il primo suono partito: da lì il browser lascia partire da soli anche i successivi. */
let unlocked = false;
/** Tenuta viva finché suona: senza riferimento alcuni browser la interrompono a metà. */
let current: SpeechSynthesisUtterance | null = null;

export const setPreferredVoice = (name: string): void => {
  preferred = name;
};

export const speechUnlocked = (): boolean => unlocked;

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
  if (!settings.listeningVoice) return false;
  if (!asked && !settings.competencies.includes('listening')) return false;
  return (await chineseVoice()) !== null;
}

export type VoiceStatus = 'loading' | 'ready' | 'missing';

/** Stato della voce cinese, aggiornato se le voci arrivano o cambiano mentre la pagina è aperta. */
export function useVoiceStatus(): VoiceStatus {
  const [status, setStatus] = useState<VoiceStatus>('loading');
  useEffect(() => {
    let alive = true;
    const check = () =>
      void chineseVoice().then((v) => {
        if (alive) setStatus(v ? 'ready' : 'missing');
      });
    check();
    if (!canSpeak()) return () => void (alive = false);
    const synth = window.speechSynthesis;
    synth.addEventListener?.('voiceschanged', check);
    // Di ritorno dalle impostazioni del telefono, dove si installa la voce.
    window.addEventListener('focus', check);
    return () => {
      alive = false;
      synth.removeEventListener?.('voiceschanged', check);
      window.removeEventListener('focus', check);
    };
  }, []);
  return status;
}

export function stopSpeaking(): void {
  if (canSpeak()) window.speechSynthesis.cancel();
  current = null;
}

export interface SpeakOptions {
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
  /** Il suono non è partito: `blocked` = il browser aspetta un tocco. */
  onProblem?: (kind: 'blocked' | 'failed') => void;
}

/**
 * Legge il testo cinese con la voce del dispositivo. Va chiamata subito dentro il tocco: dopo un'attesa
 * alcuni telefoni bloccano il suono. Falso = il dispositivo non la offre.
 */
export function speakSynthetic(text: string, options: SpeakOptions = {}): boolean {
  if (!canSpeak() || !text.trim()) return false;
  const synth = window.speechSynthesis;
  // `cancel` a vuoto, su alcuni Android, fa perdere la frase che segue.
  if (synth.speaking || synth.pending) synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const voice = pickVoice(synth.getVoices(), preferred);
  if (voice) utterance.voice = voice;
  utterance.lang = voice?.lang.replace('_', '-') ?? 'zh-CN';
  utterance.rate = options.rate ?? 0.9;
  utterance.onstart = () => {
    unlocked = true;
    options.onStart?.();
  };
  utterance.onend = () => options.onEnd?.();
  utterance.onerror = (e) => {
    options.onEnd?.();
    // Interrotta da un altro ascolto: non è un problema.
    if (e.error === 'canceled' || e.error === 'interrupted') return;
    options.onProblem?.(e.error === 'not-allowed' ? 'blocked' : 'failed');
  };
  current = utterance;
  synth.speak(current);
  return true;
}
