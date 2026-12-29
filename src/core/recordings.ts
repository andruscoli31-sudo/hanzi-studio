// Elenco delle registrazioni delle parole (`public/voci/indice.json`): quale file suona una parola e con quale voce.
import { pinyinToNumeric } from './pinyin';

/** `person` = voce di una persona; `generated` = voce sintetica creata una volta sola con un modello libero. */
export type RecordingSource = 'person' | 'generated';

export interface Recording {
  /** Nome del file senza estensione. */
  file: string;
  source: RecordingSource;
}

export interface RecordingIndex {
  person: ReadonlySet<string>;
  generated: ReadonlySet<string>;
  /** Caratteri con più letture: pinyin numerico → file. Senza la lettura giusta non si suona nulla. */
  readings: ReadonlyMap<string, ReadonlyMap<string, string>>;
}

export const NO_RECORDINGS: RecordingIndex = {
  person: new Set(),
  generated: new Set(),
  readings: new Map(),
};

const texts = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string') : [];

/** Legge l'elenco; `null` se non ha la forma attesa. */
export function parseRecordingIndex(raw: unknown): RecordingIndex | null {
  if (!raw || typeof raw !== 'object') return null;
  const { persona, generate, letture } = raw as Record<string, unknown>;
  if (!Array.isArray(persona)) return null;
  const readings = new Map<string, ReadonlyMap<string, string>>();
  if (letture && typeof letture === 'object')
    for (const [char, files] of Object.entries(letture))
      if (files && typeof files === 'object')
        readings.set(
          char,
          new Map(
            Object.entries(files).filter(
              (e): e is [string, string] => typeof e[1] === 'string',
            ),
          ),
        );
  return {
    person: new Set(texts(persona)),
    generated: new Set(texts(generate)),
    readings,
  };
}

const reading = (pinyin: string) =>
  pinyinToNumeric(pinyin).replace(/\s+/g, '').toLowerCase();

/** Registrazione di una parola. Un carattere con più letture suona solo se il pinyin dice quale. */
export function findRecording(
  index: RecordingIndex,
  text: string,
  pinyin?: string,
): Recording | null {
  const options = index.readings.get(text);
  const file = options ? (pinyin && options.get(reading(pinyin))) || '' : text;
  if (index.person.has(file)) return { file, source: 'person' };
  if (index.generated.has(file)) return { file, source: 'generated' };
  return null;
}
