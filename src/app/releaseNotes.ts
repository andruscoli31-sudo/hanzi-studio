// Novità di ogni versione, mostrate nella sezione Informazioni. Aggiornare a ogni rilascio: la versione attuale è in package.json.
export interface ReleaseNotes {
  version: string;
  it: string[];
  en: string[];
}

export const RELEASE_NOTES: ReleaseNotes = {
  version: '0.8.0',
  it: [
    'Allenamento: carte più leggibili, con colore per modalità e contatore N/M; filtri a chip per livello HSK e stato.',
    'Nuova modalità «Scrittura dei caratteri» con prompt, confronto finale e salvataggio come testo.',
    'Produzione: la frase da tradurre compare sempre, anche senza esempio.',
    'Statistiche con grafici di ripassi, ritenzione e avanzamento HSK; riquadri cliccabili.',
    'Dizionario personale: preferiti, filtro «Solo preferiti» e icona audio.',
    'Immersione: esporta e importa i testi in CSV.',
    'Impostazioni ridisegnate, con gruppi colorati e righe più leggibili.',
    'Accesso con Google per il backup remoto.',
  ],
  en: [
    'Study: more readable cards, colour per mode and N/M counter; chip filters for HSK level and status.',
    'New "Character writing" mode with prompts, final comparison and saving as text.',
    'Production: the sentence to translate is always shown, even without an example.',
    'Statistics with charts for reviews, retention and HSK progress; clickable tiles.',
    'Personal dictionary: favourites, "Favourites only" filter and audio icon.',
    'Immersion: export and import texts as CSV.',
    'Redesigned settings, with coloured groups and clearer rows.',
    'Sign in with Google for remote backup.',
  ],
};
