// Novità di ogni versione, mostrate nella sezione Informazioni. Aggiornare a ogni rilascio: la versione attuale è in package.json.
export interface ReleaseNotes {
  version: string;
  it: string[];
  en: string[];
}

export const RELEASE_NOTES: ReleaseNotes = {
  version: '0.10.0',
  it: [
    'Catalogo: parole, frasi, grammatica, errori tipici, dialoghi e testi divisi per livello HSK, in Archivio → Catalogo. Funziona anche offline.',
    'Se l’archivio è vuoto, la Home propone di iniziare dal catalogo: scegli il livello e che cosa aggiungere.',
    '«Aggiungi tutto il livello» porta le parole in archivio in una volta sola; le nuove al giorno restano nel limite che hai scelto.',
    'Le parole aggiunte dalla griglia HSK arrivano già complete di italiano e frasi, se il catalogo le conosce.',
    'Bozze: «Completa dal catalogo» riempie i campi vuoti dopo un’anteprima e non tocca quello che hai scritto.',
    'Grammatica: scegli tu quali schede nuove mettere nello studio.',
    'Per ora il catalogo ha poche voci di esempio, segnate «da verificare»: i contenuti arriveranno con i prossimi aggiornamenti.',
  ],
  en: [
    'Catalogue: words, sentences, grammar, common mistakes, dialogues and texts by HSK level, in Archive → Catalogue. It works offline too.',
    'With an empty archive, Home suggests starting from the catalogue: pick your level and what to add.',
    '“Add the whole level” brings the words into your archive in one go; new words per day stay within your limit.',
    'Words added from the HSK grid arrive complete with Italian meaning and sentences, if the catalogue knows them.',
    'Drafts: “Complete from the catalogue” fills empty fields after a preview and never touches what you wrote.',
    'Grammar: you choose which new cards to study.',
    'For now the catalogue holds a few sample items, marked “to be verified”: more content will come with future updates.',
  ],
};
