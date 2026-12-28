<!-- Resoconto giornaliero per il tutor: a cosa serve, che cosa contiene, definizioni e limiti. -->

# Resoconto per il tutor

In **Archivio → Importa / esporta → Resoconto per il tutor**: si sceglie il giorno (di default oggi) e si scarica `hanzi-studio-report-AAAA-MM-GG.md`, oppure si copia lo stesso testo negli appunti. Esempio con dati finti: [resoconto-tutor-esempio.md](resoconto-tutor-esempio.md), rigenerato con `npx vitest run src/core/dailyReport.test.ts -u`.

Il testo è sempre in italiano. In fondo c'è un blocco JSON con gli stessi numeri (`schemaVersion: 1`).

## Privacy

Il resoconto contiene solo conteggi, impostazioni di studio e parole di studio con i loro esiti. Niente testi personali del lettore, niente materiali IA, niente audio, niente note libere, niente risposte scritte, niente identificativi di dispositivo o account. Si crea sul dispositivo e non viene inviato a nessuno.

## Definizioni

- **Giorno**: da mezzanotte a mezzanotte in `Europe/Rome`, qualunque sia il fuso del dispositivo.
- **retention** = risposte con voto ≥ 2 ÷ totale. **quality** = risposte con voto ≥ 3 ÷ totale. La distribuzione dei voti 1–4 c'è sempre.
- Sugli ultimi 7 e 30 giorni la percentuale compare solo con almeno 20 risposte.
- **Ripasso infinito**: solo nella sua sezione, anche quando aggiorna gli stati.
- **Minuti di studio**: solo sessioni chiuse. Le risposte delle sessioni aperte si contano comunque.
- **Livelli**: lista HSK 3.0 inclusa nell'app, parole distinte per caratteri, ognuna nel suo livello più basso; 7-9 è una fascia sola.
- **Ascolto**: audio importato, voce sintetica e fonte sconosciuta (risposte salvate prima che la fonte venisse registrata).

## Limiti

- Per un giorno passato, scadenze, istantanea, punti deboli e impostazioni sono quelli di adesso: il resoconto lo scrive.
- L'app non ha un «livello obiettivo» per l'aggiunta automatica: `targetLevel` è sempre `null`.
