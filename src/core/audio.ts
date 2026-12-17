// Regole sui file audio importati: formati (mp3, m4a, ogg, wav), dimensione, metadati obbligatori, spazio totale.
export const MAX_AUDIO_BYTES = 5 * 1024 * 1024;

const MIME_OK = [
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/aac',
  'audio/ogg',
  'audio/x-ogg',
  'application/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
];
const EXT_OK = ['.mp3', '.m4a', '.ogg', '.oga', '.wav'];

export const AUDIO_ACCEPT = [
  ...EXT_OK,
  'audio/mpeg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/ogg',
  'audio/wav',
].join(',');

/** Restituisce la chiave di traduzione dell'errore, oppure null se il file va bene. */
export function validateAudioFile(file: {
  name: string;
  type: string;
  size: number;
}): string | null {
  const name = file.name.toLowerCase();
  const formatOk = MIME_OK.includes(file.type) || EXT_OK.some((e) => name.endsWith(e));
  if (!formatOk) return 'errors.audioFormat';
  if (file.size > MAX_AUDIO_BYTES) return 'errors.audioTooLarge';
  if (file.size === 0) return 'errors.audioEmpty';
  return null;
}

/** Tipo MIME da salvare: quello del browser o, se manca, ricavato dall'estensione. */
export function audioMimeType(file: { name: string; type: string }): string {
  if (file.type) return file.type;
  const name = file.name.toLowerCase();
  if (name.endsWith('.mp3')) return 'audio/mpeg';
  if (name.endsWith('.m4a')) return 'audio/mp4';
  if (name.endsWith('.wav')) return 'audio/wav';
  return 'audio/ogg';
}

/** Audio della parola da ascoltare: l'ultimo senza frase e con fonte e licenza complete. */
export function wordAudio<T extends { exampleId?: string } & Partial<AudioMeta>>(
  audio: readonly T[],
): T | undefined {
  return [...audio].reverse().find((a) => !a.exampleId && hasAudioMeta(a));
}

/** Licenze ammesse per i file audio importati (il file resta sul dispositivo, mai ridistribuito). */
export const AUDIO_LICENSES = [
  'cc0',
  'cc-by',
  'cc-by-sa',
  'cc-by-nc',
  'own',
  'other',
] as const;
export type AudioLicense = (typeof AUDIO_LICENSES)[number];

/** Licenze che chiedono l'attribuzione: serve il nome del parlante (o dell'autore). */
export const ATTRIBUTION_LICENSES: readonly AudioLicense[] = [
  'cc-by',
  'cc-by-sa',
  'cc-by-nc',
];

/** Metadati obbligatori di ogni file audio. */
export interface AudioMeta {
  /** Fonte: per esempio «Common Voice, versione 17» o un indirizzo. */
  source: string;
  license: AudioLicense;
  /** Testo della licenza, solo per `other`. */
  licenseText?: string;
  /** Nome del parlante o dell'autore, obbligatorio per le licenze con attribuzione. */
  speaker?: string;
}

/** Restituisce la chiave di traduzione dell'errore nei metadati, oppure null. */
export function validateAudioMeta(meta: Partial<AudioMeta>): string | null {
  if (!meta.source?.trim()) return 'listening.errors.source';
  if (!meta.license || !(AUDIO_LICENSES as readonly string[]).includes(meta.license))
    return 'listening.errors.license';
  if (meta.license === 'other' && !meta.licenseText?.trim())
    return 'listening.errors.licenseText';
  if (ATTRIBUTION_LICENSES.includes(meta.license) && !meta.speaker?.trim())
    return 'listening.errors.speaker';
  return null;
}

/** true se i metadati salvati sono completi (gli audio di prima della fase 7b non li hanno). */
export function hasAudioMeta(meta: Partial<AudioMeta>): boolean {
  return validateAudioMeta(meta) === null;
}

/** Limite dello spazio per gli audio, in MB (impostazione `audio.maxTotalMB`). */
export const AUDIO_SPACE_MB = { min: 10, max: 2000, default: 200 } as const;

/** true se il nuovo file sta nel limite di spazio. */
export function fitsAudioQuota(
  usedBytes: number,
  newBytes: number,
  limitMb: number,
): boolean {
  return usedBytes + newBytes <= limitMb * 1024 * 1024;
}

/** Nome del file senza estensione, per abbinarlo a un lemma o a una frase. */
export function baseName(fileName: string): string {
  return fileName
    .replace(/\.[^.]+$/, '')
    .normalize('NFC')
    .trim();
}
