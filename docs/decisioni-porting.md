# Decisioni del porting da Hanzi SRS

Fonte di tutte le decisioni in questo documento: risposta dell'utente del 17/12/2026, al prompt «porting di Hanzi SRS in Hanzi Studio» (versione 2).

## Decisioni di prodotto

| Tema                                                          | Decisione                                                                                                                                                                             |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sincronizzazione tra dispositivi                              | Rinviata. Resta il solo backup unidirezionale su Supabase. Niente login email né unione parola per parola.                                                                            |
| Progressi delle vecchie versioni Produzione, Pinyin e Ascolto | Non decisa. La mappatura dell'import resta invariata (tutto in `recognition`). Nel riepilogo dell'import si conta solo quanti progressi di quelle versioni ci sono.                   |
| Immagini Wikimedia Commons                                    | Portate. La regola sui servizi esterni è cambiata (vedi `CLAUDE.md`, regola 4): ammessa solo la lettura pubblica di Wikimedia Commons per le immagini, con licenza e autore mostrati. |
| Significati da CC-CEDICT                                      | Tenuti, con attribuzione. Non usati per scomporre le parole né per l'import. Attribuzione nella schermata Info.                                                                       |
| Interactive Hanzi                                             | Rinviato. Solo un punto di estensione vuoto (`src/core/wordSources.ts`).                                                                                                              |
| Sistema di scrittura                                          | Entrambi tenuti, scelta nelle impostazioni (sezione Scrittura). Predefinito: Hanzi Studio.                                                                                            |

## Colori

Token già presenti in `src/styles/tokens.css` e controllati da `src/styles/vecchiaApp.test.ts`: quelli della vecchia app.

Aggiunti in questo porting:

- `--comp-writing` (`#0b6e6e`, come `--wri` della vecchia app): già presente, confermato.

Da aggiungere con i blocchi successivi, con la motivazione nel blocco che li usa.

## Eccezioni alle regole

Nessuna al momento.

## Redesign: palette rinnovata (decisione dell'utente)

- La palette della vecchia app non è più il riferimento per i colori. `src/styles/palette.test.ts` (ex `vecchiaApp.test.ts`) controlla i valori nuovi.
- Accento primario: teal profondo `#0f6b63` (tema scuro `#5fd0c4`). Il commento precedente in `tokens.css` parlava di teal con un valore rosso: ora il codice e il commento coincidono.
- Rosso solo per le azioni distruttive: `--color-danger` (reset, eliminazione definitiva, card di pericolo). `--color-error` resta per i messaggi d'errore.
- Sezioni: Allenamento usa l'accento; Archivio/Immersione blu, Bozze ocra, Statistiche verde, Impostazioni ardesia. Restano le otto competenze della vecchia app.
- Tema scuro: superfici più chiare di un passo, bordo più visibile, ombra sostituita da un bordo.
- Ogni coppia testo/sfondo nuova è in `contrasto.test.ts` (almeno 4,5:1).
