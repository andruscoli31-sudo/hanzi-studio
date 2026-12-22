// Novità di ogni versione, mostrate nella sezione Informazioni. Aggiornare a ogni rilascio: la versione attuale è in package.json.
export interface ReleaseNotes {
  version: string;
  it: string[];
  en: string[];
}

export const RELEASE_NOTES: ReleaseNotes = {
  version: '0.9.1',
  it: [
    "Nell'app Android l'intestazione non finisce più sotto l'ora e le icone del telefono.",
    'Interactive Hanzi collegata: le parole che incontri in video, canzoni e articoli arrivano in cima alle Bozze, con frase, fonte e minuto.',
    '«Visto nel mondo reale» nella scheda di ogni parola e in Approfondisci, con il pulsante per riascoltare quel punto.',
    'Da scheda, ripasso, Bozze, Statistiche e griglia HSK si cerca una parola in Interactive e si torna al punto di partenza, anche a metà ripasso.',
    'Sincronizzazione tra dispositivi: i ripassi fatti altrove si sommano, le parole doppie si uniscono, prima si salva una copia di sicurezza.',
    'Tema, pinyin, dimensione del testo e minuti al giorno in comune tra le due app (si possono separare).',
  ],
  en: [
    'In the Android app the header no longer sits under the clock and system icons.',
    'Interactive Hanzi connected: words you meet in videos, songs and articles arrive at the top of Drafts, with sentence, source and minute.',
    '“Seen in the real world” on every word card and in Deepen, with a button to hear that moment again.',
    'From card, review, Drafts, Statistics and HSK grid you can look a word up in Interactive and return where you were, even mid-review.',
    'Sync between devices: reviews done elsewhere add up, duplicate words are merged, a safety copy is saved first.',
    'Theme, pinyin, text size and daily minutes shared by the two apps (they can be separated).',
  ],
};
