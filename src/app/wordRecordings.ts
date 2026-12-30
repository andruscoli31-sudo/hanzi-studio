// Registrazioni delle parole, servite dallo stesso sito dell'app: elenco, riproduzione e ripiego sulla voce del dispositivo.
import { useEffect, useState } from 'react';
import type { StudySettings } from '../core/studySettings';
import type { Lemma } from '../core/model';
import { NO_RECORDINGS, findRecording, parseRecordingIndex } from '../core/recordings';
import type { Recording, RecordingIndex } from '../core/recordings';
import {
  canSpeak,
  preferredSpeechRate,
  speakSynthetic,
  spokenListeningReady,
  stopSpeaking,
} from './speech';
import type { SpeakOptions } from './speech';

const folder = `${import.meta.env.BASE_URL}voci/`;
let index: RecordingIndex = NO_RECORDINGS;
let loading: Promise<RecordingIndex> | null = null;
let playing: HTMLAudioElement | null = null;

/** Elenco delle registrazioni. Se non arriva si riprova la volta dopo e vale la voce del dispositivo. */
export function loadRecordings(): Promise<RecordingIndex> {
  loading ??= fetch(`${folder}indice.json`)
    .then((r) => (r.ok ? (r.json() as Promise<unknown>) : null))
    .then((raw) => {
      const parsed = parseRecordingIndex(raw);
      if (parsed) index = parsed;
      else loading = null;
      return index;
    })
    .catch(() => {
      loading = null;
      return index;
    });
  return loading;
}

export const recordingOf = (text: string, pinyin?: string): Recording | null =>
  findRecording(index, text, pinyin);

/** Registrazione della parola, `null` se non c'è; `undefined` finché l'elenco non è letto. */
export function useRecording(
  text: string,
  pinyin?: string,
): Recording | null | undefined {
  const [known, setKnown] = useState<RecordingIndex | undefined>(
    index === NO_RECORDINGS ? undefined : index,
  );
  useEffect(() => {
    let alive = true;
    void loadRecordings().then((x) => {
      if (alive) setKnown(x);
    });
    return () => {
      alive = false;
    };
  }, []);
  return known && findRecording(known, text, pinyin);
}

/** Testo che dice di chi è la voce: persona, voce creata al computer o voce del dispositivo. */
export const sourceKey = (r: Recording | null | undefined) =>
  r?.source === 'person' ? 'voice.recorded' : r ? 'voice.generated' : 'voice.disclaimer';

/** Con che cosa si può proporre l'ascolto delle parole senza un audio importato. */
export async function listeningSources(
  lemmas: readonly Lemma[],
  settings: Pick<StudySettings, 'competencies' | 'listeningVoice'>,
  asked = false,
  /** Serve solo a scegliere le carte: se ogni parola ha una registrazione non si aspetta la voce del dispositivo. */
  countOnly = false,
): Promise<{ syntheticVoice: boolean; recordedLemmaIds: ReadonlySet<string> }> {
  if (!asked && !settings.competencies.includes('listening'))
    return { syntheticVoice: false, recordedLemmaIds: new Set() };
  const voice = spokenListeningReady(settings, asked);
  const known = await loadRecordings();
  // Con la voce sintetica spenta restano le registrazioni di una persona.
  const usable = lemmas.filter((l) => {
    const r = findRecording(known, l.simplified, l.pinyin);
    return r && (r.source === 'person' || settings.listeningVoice);
  });
  const syntheticVoice =
    countOnly && usable.length === lemmas.length ? false : await voice;
  return { syntheticVoice, recordedLemmaIds: new Set(usable.map((l) => l.id)) };
}

export function stopWord(): void {
  playing?.pause();
  playing = null;
  stopSpeaking();
}

/** Pronuncia una parola: la registrazione se c'è, altrimenti (o se il file non arriva) la voce del dispositivo. */
export function speakWord(
  text: string,
  options: SpeakOptions & { pinyin?: string } = {},
): void {
  stopWord();
  const recording = recordingOf(text, options.pinyin);
  if (!recording) {
    speakSynthetic(text, options);
    return;
  }
  const audio = new Audio(`${folder}${encodeURIComponent(recording.file)}.mp3`);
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
