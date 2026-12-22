# Sincronizzazione tra dispositivi

Stato: in uso dalla versione 0.9.0. Sostituisce la strategia «dispositivo primario, sola aggiunta» del 19/12/2026, per decisione del titolare del 22/12/2026: si studia su telefono, tablet e computer e i ripassi si sommano. Cambia anche il modello «primario» indicato nella specifica (sezione Sincronizzazione e offline-first).

## Come funziona, in breve

- L'app lavora sempre sull'archivio del dispositivo. La sincronizzazione è un'operazione di fondo: parte dopo l'accesso, a ogni modifica (con un piccolo ritardo), al ritorno in primo piano e al ritorno della rete.
- Prima della **prima** unione l'app salva una copia di sicurezza completa (motivo «prima di unire questo dispositivo agli altri»), ripristinabile da Impostazioni → Dati e backup.
- Motore, tabelle e regole sono comuni con Interactive Hanzi: `src/ponte/sincro.ts` e `supabase/hanzi-comune.sql`, uguali nei due repository. Un lucchetto del browser evita che le due app sincronizzino insieme.

## Chi vince

| Dato                                                         | Regola                                                                                                            |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Risposte (`reviews`, `grammarReviews`)                       | si sommano: nessuna sostituisce un'altra                                                                          |
| Stati di ripasso                                             | non «vince» un dispositivo: si ricalcolano dalle risposte unite, in ordine di data, con gli stessi parametri      |
| Eventi                                                       | si sommano, non cambiano mai                                                                                      |
| Schede, categorie, esempi, testi, impostazioni dell'archivio | vale la modifica più recente; la versione precedente resta in `hanzi_storia`                                      |
| Stessa parola creata su due dispositivi                      | diventa una sola scheda (la più vecchia), con significati, esempi, tag e risposte di entrambe e un evento `merge` |
| Risposta annullata                                           | sparisce ovunque; le risposte date dopo altrove ripartono dallo stato di prima dell'annullata                     |
| Eliminazioni definitive                                      | si propagano. Se mancano molte righe insieme l'app si ferma e chiede conferma                                     |

Gli stati si ricalcolano solo quando la catena delle risposte non torna (`mergeReviewHistory` in `src/core/reviewMerge.ts`): una cronologia già coerente non viene toccata, comprese quelle importate dalla vecchia app.

## Cosa resta sul dispositivo

File audio, copie di sicurezza, code del backup, preferenze di visualizzazione e chiavi tecniche (`src/core/settingsClassification.ts`).

## Accesso e protezione

- Accesso con Google o link via email, lo stesso del backup. Ogni utente legge solo le proprie righe (RLS) e scrive solo con la funzione `hanzi_invia`. Nell'app c'è solo la chiave pubblica.
- Se si entra con un account diverso da quello già unito, l'app si ferma e chiede: non mescola mai due account da sola.
- Senza accesso, senza rete o senza le tabelle sul server l'app funziona come prima e lo stato è scritto in Impostazioni → Interactive e dispositivi.

## Prove

`src/data/sync/portaStudio.test.ts`: due e tre dispositivi, ripassi intrecciati, doppioni, dispositivo rimasto indietro, eliminazioni, e operazioni casuali con controllo che alla fine gli archivi siano identici. `src/ponte/sincro.test.ts` prova il file SQL vero su un Postgres in memoria.
