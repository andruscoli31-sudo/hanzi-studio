// Ascolto (fase 7b): abbinamento dei file ai lemmi o alle frasi, scelta dell'esercizio e verifica del dettato.
import type { Example, Lemma } from './model';
import { normalizeAnswer } from './production';
import { pinyinToNumeric } from './pinyin';
import { baseName } from './audio';

/** Velocità di ascolto scelta dall'utente (tabella `settings`). */
export const SETTING_AUDIO_RATE = 'audio.rate';

/** Velocità di riproduzione ammesse. */
export const PLAYBACK_RATE = { min: 0.5, max: 1.2, step: 0.1, default: 1 } as const;

export function clampRate(rate: number): number {
  const r = Math.round(rate * 10) / 10;
  return Math.min(PLAYBACK_RATE.max, Math.max(PLAYBACK_RATE.min, r));
}

export type AudioTarget =
  { kind: 'lemma'; lemmaId: string } | { kind: 'example'; exampleId: string };

/**
 * Abbinamento proposto dal nome del file: i caratteri di un lemma (书.mp3), il pinyin numerico (shu1.mp3)
 * o il testo di una frase d'esempio. Se più lemmi corrispondono, nessuna proposta (si sceglie a mano).
 */
export function guessTarget(
  fileName: string,
  lemmas: readonly Lemma[],
  examples: readonly Example[],
): AudioTarget | null {
  const name = baseName(fileName);
  if (!name) return null;
  const active = lemmas.filter((l) => !l.archived);
  const byChars = active.filter((l) => l.simplified === name);
  if (byChars.length === 1) return { kind: 'lemma', lemmaId: byChars[0].id };
  const plain = name.toLowerCase().replace(/[\s_-]+/g, '');
  const byPinyin = active.filter((l) => l.pinyinNumeric.replace(/\s+/g, '') === plain);
  if (byPinyin.length === 1) return { kind: 'lemma', lemmaId: byPinyin[0].id };
  const norm = normalizeAnswer(name);
  const ex = examples.filter((e) => normalizeAnswer(e.chinese) === norm);
  if (ex.length === 1) return { kind: 'example', exampleId: ex[0].id };
  return null;
}

/** Esercizio di ascolto: scelta della parola sentita, oppure dettato (della parola o della frase). */
export type ListeningKind = 'choice' | 'dictation';

/**
 * Alterna scelta e dettato con il numero di ripassi. Con l'audio di una frase del lemma, il dettato è
 * sulla frase; altrimenti sulla parola.
 */
export function listeningKind(rotation: number): ListeningKind {
  return rotation % 2 === 0 ? 'choice' : 'dictation';
}

/** Da dove viene il suono di una risposta di ascolto: file importato dall'utente o voce sintetica del dispositivo. */
export type AudioSource = 'imported' | 'recorded' | 'tts';

/** Con la voce sintetica il dettato passa alla frase solo se è breve. */
export const SPOKEN_SENTENCE_MAX = 14;

/** Tipologia degli errori di ascolto (specifica, «Ascolto e fonologia»). */
export type ListeningErrorKind = 'empty' | 'tone' | 'syllable' | 'lexical';

export interface DictationTarget {
  /** Testo atteso in caratteri. */
  chinese: string;
  /** Pinyin atteso (diacritici o numeri). */
  pinyin: string;
  /** Parole dell'archivio che suonano uguali (他, 她): a orecchio non si distinguono, quindi valgono. */
  homophones?: readonly string[];
}

export type DictationVerdict =
  | { correct: true; mode: 'chinese' | 'pinyin' }
  | { correct: false; errorKind: ListeningErrorKind };

/** Esito del dettato salvato nella risposta (`review.listening`), senza audio. */
export interface ListeningOutcome {
  kind: ListeningKind;
  target: 'word' | 'sentence';
  answer: string;
  correct: boolean;
  errorKind?: ListeningErrorKind;
  /** Velocità usata per l'ultimo ascolto. */
  rate: number;
  /** Quante volte è stato ascoltato. */
  plays: number;
}

const HAN = /\p{Script=Han}/u;
const letters = (numeric: string) => numeric.replace(/[0-9\s]/g, '');

/**
 * Verifica il dettato. Risposta in caratteri: giusta se coincide (normalizzata) con il testo atteso,
 * altrimenti «mancato recupero lessicale». Risposta in pinyin: giusta se coincide con il pinyin atteso
 * (toni compresi, neutro scritto o no); stesse lettere e toni diversi = «confusione tonale»; lettere
 * diverse = «sillaba non riconosciuta».
 */
export function checkDictation(
  answer: string,
  target: DictationTarget,
): DictationVerdict {
  const raw = answer.trim();
  if (!raw) return { correct: false, errorKind: 'empty' };
  if (HAN.test(raw)) {
    return [target.chinese, ...(target.homophones ?? [])].some(
      (x) => normalizeAnswer(raw) === normalizeAnswer(x),
    )
      ? { correct: true, mode: 'chinese' }
      : { correct: false, errorKind: 'lexical' };
  }
  const expected = pinyinToNumeric(target.pinyin)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const given = normalizeAnswer(raw).replace(/[^a-z0-9]/g, '');
  const noNeutral = (s: string) => s.replace(/5/g, '');
  if (given === expected || noNeutral(given) === noNeutral(expected))
    return { correct: true, mode: 'pinyin' };
  if (letters(given) === letters(expected)) return { correct: false, errorKind: 'tone' };
  return { correct: false, errorKind: 'syllable' };
}
