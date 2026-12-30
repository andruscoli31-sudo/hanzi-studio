<!-- Resoconto giornaliero per il tutor: a cosa serve, che cosa contiene, definizioni e limiti. -->

# Resoconto per il tutor

In **Archivio → Importa / esporta → Resoconto per il tutor**: si sceglie il giorno (di default oggi) e si scarica `hanzi-studio-report-AAAA-MM-GG.md`, oppure si copia lo stesso testo negli appunti. Esempio con dati finti: [resoconto-tutor-esempio.md](resoconto-tutor-esempio.md), rigenerato con `npx vitest run src/core/dailyReport.test.ts -u`.

Il testo è sempre in italiano. In fondo c'è un blocco JSON con gli stessi numeri (`schemaVersion: 3`).

Lo stesso resoconto si allega alle istruzioni per l'AI da **Home → Prepara un testo con la tua AI** (`docs/contenuti-ai.md`).

## Versione 2

Aggiunge alla versione 1, senza cambiare i campi di prima:

| Campo JSON                              | Contenuto                                                                                                                                        |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `today.wrongWords`                      | parole con almeno un «Di nuovo» nel giorno, con volte e competenze                                                                               |
| `confusions.today`, `confusions.last30` | coppie scritte o indicate una al posto dell'altra                                                                                                |
| `aiActivities`                          | contenuti dell'AI su cui si è lavorato nel giorno: titolo, domande a cui si è risposto, risposta, motivazione e autovalutazione; `null` se tolte |
| `points`                                | totale, obiettivo e provenienza; `null` se i punti sono nascosti                                                                                 |
| `note`                                  | nota scritta per questo resoconto; `null` se manca o è stata tolta                                                                               |

## Privacy

Il resoconto contiene conteggi, impostazioni di studio e parole di studio con i loro esiti. Escono testi scritti dallo studente in due soli casi: le **risposte ai contenuti dell'AI** e la **nota** scritta apposta. Prima di copiare o scaricare, un riepilogo dice che cosa c'è dentro e permette di togliere ciascuna delle due.

Restano sempre fuori: testi del lettore, testo dei materiali dell'AI, risposte scritte negli esercizi, note delle schede, audio, identificativi di dispositivo o account. Il resoconto si crea sul dispositivo e non viene inviato a nessuno. La nota resta in localStorage, solo per il giorno a cui si riferisce, e non entra nei backup.

## Definizioni

- **Giorno**: da mezzanotte a mezzanotte nel fuso del dispositivo, scritto nei metadati.
- **retention** = risposte con voto ≥ 2 ÷ totale. **quality** = risposte con voto ≥ 3 ÷ totale. La distribuzione dei voti 1–4 c'è sempre.
- Sugli ultimi 7 e 30 giorni la percentuale compare solo con almeno 20 risposte.
- **Ripasso infinito**: solo nella sua sezione, anche quando aggiorna gli stati.
- **Minuti di studio**: solo sessioni chiuse. Le risposte delle sessioni aperte si contano comunque.
- **Livelli**: lista HSK 3.0 inclusa nell'app, parole distinte per caratteri, ognuna nel suo livello più basso; 7-9 è una fascia sola.
- **Ascolto**: audio importato, voce sintetica e fonte sconosciuta (risposte salvate prima che la fonte venisse registrata).

## Limiti

- Per un giorno passato, scadenze, istantanea, punti deboli e impostazioni sono quelli di adesso: il resoconto lo scrive.
- L'app non ha un «livello obiettivo» per l'aggiunta automatica: `targetLevel` è sempre `null`.
