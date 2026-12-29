// Registrazioni vere delle parole, servite dallo stesso sito dell'app: elenco, riproduzione e ripiego sulla voce del dispositivo.
import { useEffect, useState } from 'react';
import { canSpeak, preferredSpeechRate, speakSynthetic, stopSpeaking } from './speech';
import type { SpeakOptions } from './speech';

const folder = `${import.meta.env.BASE_URL}voci/`;
let words = new Set<string>();
let loading: Promise<ReadonlySet<string>> | null = null;
let playing: HTMLAudioElement | null = null;

/** Parole con una registrazione. Se l'elenco non arriva si riprova la volta dopo e vale la voce del dispositivo. */
export function loadRecordings(): Promise<ReadonlySet<string>> {
  loading ??= fetch(`${folder}indice.json`)
    .then((r) => (r.ok ? (r.json() as Promise<{ parole?: unknown }>) : null))
    .then((data) => {
      if (Array.isArray(data?.parole))
        words = new Set(data.parole.filter((w): w is string => typeof w === 'string'));
      else loading = null;
      return words;
    })
    .catch(() => {
      loading = null;
      return words;
    });
  return loading;
}

/** Vero se la parola ha una registrazione; `undefined` finché l'elenco non è letto. */
export function useHasRecording(text: string): boolean | undefined {
  const [known, setKnown] = useState<ReadonlySet<string> | undefined>(
    words.size ? words : undefined,
  );
  useEffect(() => {
    let alive = true;
    void loadRecordings().then((w) => {
      if (alive) setKnown(w);
    });
    return () => {
      alive = false;
    };
  }, []);
  return known?.has(text);
}

export function stopWord(): void {
  playing?.pause();
  playing = null;
  stopSpeaking();
}

/** Pronuncia una parola: la registrazione se c'è, altrimenti (o se il file non arriva) la voce del dispositivo. */
export function speakWord(text: string, options: SpeakOptions = {}): void {
  stopWord();
  if (!words.has(text)) {
    speakSynthetic(text, options);
    return;
  }
  const audio = new Audio(`${folder}${encodeURIComponent(text)}.mp3`);
  playing = audio;
  audio.playbackRate = options.rate ?? preferredSpeechRate();
  audio.onended = () => options.onEnd?.();
  audio.play().then(
    () => options.onStart?.(),
    (e: unknown) => {
      // Fermata da un altro ascolto: nessun avviso.
      if (playing !== audio) return;
      playing = null;
      if (e instanceof DOMException && e.name === 'NotAllowedError')
        options.onProblem?.('blocked');
      else if (canSpeak()) speakSynthetic(text, options);
      else options.onProblem?.('failed');
    },
  );
}
