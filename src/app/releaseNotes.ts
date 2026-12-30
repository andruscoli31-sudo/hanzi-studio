// Novità di ogni versione, mostrate nella sezione Informazioni. Aggiornare a ogni rilascio: la versione attuale è in package.json.
export interface ReleaseNotes {
  version: string;
  it: string[];
  en: string[];
}

export const RELEASE_NOTES: ReleaseNotes = {
  version: '0.14.0',
  it: [
    'Primo avvio in due scelte: da dove parti e quante parole al giorno, poi subito la prima carta.',
    'Immersione è nella barra in basso. Le Bozze sono in Archivio, con un avviso che compare solo se manca qualcosa.',
    'Meno pagine doppie: una sola per la tua AI, una sola per le parole da completare, una sola per aggiungere un testo (.txt, .md, .csv, .xlsx).',
    'Statistiche in una schermata: quattro numeri e un grafico. Tutto il resto si apre con un tocco.',
    'La Home si apre più in fretta: non aspetta più la voce del telefono quando non serve.',
    'La Home comincia dallo studio e dice un solo numero: le carte che trovi davvero nella sessione.',
    'Il limite di ripassi al giorno ora funziona: raggiunto il limite, il resto aspetta domani, oppure continui lo stesso.',
    'Impostazioni senza voci finte: restano solo quelle che hanno un effetto. Ora funzionano anche grandezza dei caratteri, colori dei toni, animazioni e suoni.',
    'Archivio: la ricerca e i filtri si leggono di nuovo.',
    'Il limite di parole nuove ora vale anche per gli accoppiamenti: con 0 non arriva nessuna parola mai vista.',
    'Impostazioni → Ripasso più compatta, con le spiegazioni che si aprono con «?».',
    'Audio per 6.347 parole HSK, anche se la voce del telefono è muta: 4.961 file con la voce di una persona, 1.386 con una voce sintetica.',
    '«Prova la voce» ora trova la causa quando non si sente niente: volume, motore vocale del telefono o voce cinese mancante.',
    'Voce del telefono più affidabile: se un modo non suona, l’app ne prova altri. In Impostazioni → Audio c’è «Prova la voce».',
    'La «Riproduzione automatica» ora funziona in tutte le modalità di ripasso.',
    'Testi dalla tua AI: copi le istruzioni, incolli la risposta e la lettura entra nella sessione, con pinyin, traduzione e domande.',
    'Punti e dinastie: ogni giorno si parte dagli Shang e si sale fino ai Tang e oltre. Sfide della settimana e traguardi. Si possono nascondere dalle Impostazioni.',
    'Ascolto anche senza audio importato, con la voce cinese del telefono.',
    'Le parole simili non compaiono più vicine, e l’app ricorda quali confondi.',
    'Resoconto per il tutor: ora ci sono errori, parole confuse, risposte ai testi, punti e una tua nota.',
  ],
  en: [
    'First run in two choices: where you start and how many words a day, then straight to the first card.',
    'Immersion is in the bottom bar. Drafts live in the Archive, with a notice that appears only if something is missing.',
    'Fewer duplicate pages: one for your AI, one for words to complete, one for adding a text (.txt, .md, .csv, .xlsx).',
    'Statistics on one screen: four numbers and one chart. Everything else opens with a tap.',
    'Home opens faster: it no longer waits for the phone’s voice when it isn’t needed.',
    'Home starts with studying and shows one number: the cards you will really find in the session.',
    'The daily review limit now works: once reached, the rest wait for tomorrow, or you can keep going.',
    'Settings without fake entries: only those with an effect remain. Character size, tone colours, animations and sounds now work too.',
    'Archive: search and filters are readable again.',
    'The new-word limit now covers matching rounds too: with 0, no unseen words arrive.',
    'Settings → Review is more compact, with explanations that open with “?”.',
    'Audio for 6,347 HSK words, even if the phone’s voice is silent: 4,961 files with a person’s voice, 1,386 with a synthetic one.',
    '“Test the voice” now finds the cause when nothing is heard: volume, the phone’s speech engine or a missing Chinese voice.',
    'More reliable phone voice: if one way is silent, the app tries others. Settings → Audio now has “Test the voice”.',
    'Autoplay now works in every review mode.',
    'Texts from your AI: copy the instructions, paste the answer and the reading joins your session, with pinyin, translation and questions.',
    'Points and dynasties: each day starts with the Shang and climbs to the Tang and beyond. Weekly challenges and milestones. You can hide them in Settings.',
    'Listening works without imported audio too, using your phone’s Chinese voice.',
    'Similar words no longer appear close together, and the app remembers which ones you mix up.',
    'Tutor report: now with mistakes, mixed-up words, answers to texts, points and your own note.',
  ],
};
