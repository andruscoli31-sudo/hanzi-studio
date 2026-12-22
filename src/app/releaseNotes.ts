// Novità di ogni versione, mostrate nella sezione Informazioni. Aggiornare a ogni rilascio: la versione attuale è in package.json.
export interface ReleaseNotes {
  version: string;
  it: string[];
  en: string[];
}

export const RELEASE_NOTES: ReleaseNotes = {
  version: '0.10.1',
  it: [
    'Lista HSK: corrette le letture sbagliate di molte parole comuni, per esempio 还 hái e 便宜 piányi.',
    'Lista HSK: al posto dei cognomi e delle varianti rare ora c’è il significato inglese comune.',
    'Le parole che hai già in archivio non cambiano: se una ha la lettura sbagliata, correggila dalla sua scheda.',
  ],
  en: [
    'HSK list: fixed the wrong readings of many common words, for example 还 hái and 便宜 piányi.',
    'HSK list: the common English meaning now replaces surnames and rare variants.',
    'Words already in your archive do not change: if one has a wrong reading, fix it from its page.',
  ],
};
