// Regole sui file audio personali: formati ammessi (mp3, m4a, ogg) e dimensione massima (2 MB).
export const MAX_AUDIO_BYTES = 2 * 1024 * 1024;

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
];
const EXT_OK = ['.mp3', '.m4a', '.ogg', '.oga'];

export const AUDIO_ACCEPT = [
  ...EXT_OK,
  'audio/mpeg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/ogg',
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
  return 'audio/ogg';
}
