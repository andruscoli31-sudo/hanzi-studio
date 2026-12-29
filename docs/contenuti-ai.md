<!-- Contenuti preparati da un'AI: formato hanzi-studio/import@2, riparazioni, reimportazione, sessione, dati salvati. -->

# Contenuti preparati dall'AI

L'app non chiama nessuna AI. Le istruzioni si copiano in un'AI qualsiasi; la risposta si incolla o si apre da file in `/contenuti/aggiungi`.

## Formato `hanzi-studio/import@2`

`{ "schema", "ai", "activities": [...], "items": [...] }`. `items` accetta gli elementi della versione 1, che resta leggibile. L'esempio completo e controllato dai test è `TUTOR_EXAMPLE` in `src/core/tutorPrompt.ts`.

| Campo dell'attività | Regola                                                                                                                    |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `kind`              | `reading`, `dialogue`, `grammar`, `weakness`                                                                              |
| `id`                | stabile, lettere, cifre e trattini                                                                                        |
| `day`               | AAAA-MM-GG; se manca o è passato vale oggi                                                                                |
| `minutes`           | se manca si stima                                                                                                         |
| `title`             | `{ zh, pinyin, it }`, l'italiano è obbligatorio                                                                           |
| `sentences`         | una frase per elemento con `zh`, `pinyin`, `it`; nei dialoghi `speaker`                                                   |
| `formula`           | per `grammar`: `pattern`, `pinyin`, `explanation`, `examples`                                                             |
| `questions`         | almeno una: `choice` (la risposta è il testo di un'opzione) o `trueFalse` con `reason`; sempre `explanation` nelle scelte |

Un'attività con anche un solo errore non entra; le altre sì. Per ogni errore c'è una spiegazione per l'utente e un messaggio pronto per l'AI (`messageForAi`).

## Riparazioni (`src/core/looseJson.ts`)

Testo attorno al blocco, virgole in più, commenti, virgolette curve o dritte dentro i testi, a capo, parentesi finali mancanti. Un testo interrotto dentro una frase si rifiuta: manca del contenuto, e il contenuto non si indovina.

## Reimportare

Stesso `id` e stesso contenuto: niente cambia. Contenuto corretto: si aggiorna, ma le domande a cui si è già risposto restano com'erano. Stesso `id` con un testo diverso: entra come attività nuova, con un `id` proprio.

## Dove finiscono i dati

Schema Dexie 13: `activities` (contenuto), `activityProgress` (passo, risposte, tempo, rinvio), `days` (per i punti). Tutte in backup, ripristino e sincronizzazione. Eventi `activity.imported`, `activity.answered`, `activity.completed`. Nessuna risposta tocca `srsStates` o `reviews`. Il punto esatto della lettura (frase visibile, motivazione a metà) sta in localStorage, solo sul dispositivo.

## Nella sessione

`srs.tutorMoment`: inizio (predefinito), tra le carte, fine. Solo nella sessione di oggi senza filtri. Un'attività già iniziata si riprende subito. «Più tardi oggi» la lascia in Home; il giorno dopo passa in «Da riprendere» in `/contenuti`.

## Sicurezza

I contenuti sono dati non fidati: si mostrano sempre come testo, mai come HTML.
