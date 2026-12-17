# Scrittura a mano

<!-- Fase 5: libreria scelta, motivazione, licenze, funzionamento, tempi misurati e limiti della scrittura a mano. -->

## Requisiti

Dalla specifica (`docs/specifica.md`):

- modalità «significato → carattere, con tratti» e «scrittura da memoria con tratti» (Ripasso multimodale);
- «esercizio a tratti con **verifica dell'ordine**, non solo del risultato finale. Gli errori di ordine sono classificati come errori grafici» (Etimologia, caratteri e componenti);
- ordine dei tratti con animazione e direzione; animazioni disattivabili; testo alternativo per le immagini dei tratti; nessuna informazione data solo dal colore;
- immagini dei tratti vettoriali o generate in locale.

Dalla richiesta della fase 5: area di scrittura a metà o a schermo intero, tocco e mouse, «cancella ultimo tratto» e «cancella tutto», almeno 3 candidati, confronto con il carattere atteso, feedback con il carattere corretto in un riquadro di riferimento, competenza propria nella coda di ripasso, tutto sul dispositivo, nessun tratto salvato.

## Scelta

**hanzi-writer** (licenza MIT) come motore principale, in modalità quiz: verifica ogni tratto mentre viene disegnato, nell'ordine, e ne controlla la direzione. È ciò che chiede la specifica.

I **dati dei tratti** vengono da **hanzi-writer-data**, derivati da Make Me a Hanzi e dai font Arphic, con licenza **Arphic Public License**. Questa licenza permette di copiare, modificare e ridistribuire i dati, a condizione di tenere inalterato il file di licenza. Non era nell'elenco delle licenze ammesse da CLAUDE.md: l'utente l'ha accettata in fase 5 e l'elenco è stato aggiornato.

- File di licenza: `licenses/ARPHICPL.TXT` nel repository, e `strokes/ARPHICPL.TXT` accanto ai dati pubblicati.
- `npm run strokes` copia i 9.574 file (uno per carattere, circa 47 MB in tutto) in `public/strokes/`, escluso dal repository. Lo script gira da solo prima di `npm run dev`, `npm run build` e `npm run test:e2e`.
- I dati si leggono dallo stesso sito dell'app (`strokes/<carattere>.json`). Il service worker non li mette nella precache (sarebbero troppi), ma li tiene alla prima lettura: i caratteri già usati restano disponibili offline.

### Opzioni scartate

| Opzione                                 | Motivo                                                             |
| --------------------------------------- | ------------------------------------------------------------------ |
| HanziLookupJS (riconoscimento libero)   | non verifica l'ordine dei tratti; licenza del codice da verificare |
| Zinnia in WebAssembly                   | nessun pacchetto pronto, progetto fermo, modello in LGPL           |
| Modelli TensorFlow.js (rete neurale)    | addestrati su dati per uso non commerciale; 5–20 MB più il motore  |
| Handwriting.js / API di Google          | inviano i tratti a un server esterno                               |
| Handwriting Recognition API del browser | solo su alcuni Chrome, non su iPhone né su Firefox                 |

## Come funziona

1. La scheda mostra il significato (e la parte del discorso). Il pinyin resta nascosto fino alla risposta.
2. Lo studente scrive ogni carattere della parola nell'area (`WritingPad`). hanzi-writer accetta un tratto solo se corrisponde al **prossimo** tratto atteso.
3. Ogni tratto rifiutato è classificato da `classifyMistake` (`src/core/handwriting.ts`):
   - **direzione**: il tratto atteso, tracciato al contrario;
   - **ordine**: somiglia a un tratto successivo del carattere (distanza media ≤ 220 nel box 1024, e più vicina di quella dal tratto atteso);
   - **forma**: non somiglia a nessun tratto rimasto.

   Dopo 3 errori sullo stesso tratto compare il suggerimento.

4. Strumenti: **Cancella ultimo tratto** (riparte dal tratto prima), **Cancella tutto**, **Schermo intero / Metà schermo**, **Non lo so** (chiude l'esercizio).
5. **Esito** (`evaluateWriting`): corretto se tutti i caratteri sono completati, senza errori di ordine o di direzione e senza suggerimenti. Gli errori di forma non rendono sbagliata la risposta, perché il motore li ha già fatti ripetere. Ordine e direzione sono **errori grafici**.
   - Corretto: lo studente sceglie il voto (Difficile, Bene, Facile), come nelle altre modalità.
   - Sbagliato: vale «Again» e si registra subito; compare «Avanti».
6. **Feedback**: corretto o sbagliato, i conteggi per tipo di errore, il carattere corretto con il pinyin in un riquadro di riferimento e il pulsante **Mostra l'ordine dei tratti**. L'animazione parte solo con il pulsante, e con «riduci movimento» attivo il carattere compare senza animazione.
7. **Candidati**: alla fine il riconoscimento locale (`rankCandidates`) confronta i tratti disegnati con i caratteri dell'archivio (al massimo 400, prima quelli della sessione) e mostra i primi 3, con il pinyin. Scegliendone uno, l'app dice se è il carattere atteso. È un confronto in più: il voto lo decide la verifica tratto per tratto.

## Dati salvati

- Competenza `writing`, con il proprio stato SRS per lemma, calcolato da `recordReview` come le altre. Nessuna modifica alla logica di ripasso della fase 2, oltre all'aggiunta della competenza alla coda. In coda vanno solo i lemmi fatti tutti di caratteri cinesi.
- Nella risposta, il campo facoltativo `writing` (non indicizzato, **nessuna nuova versione Dexie**): per ogni carattere i tratti totali, se è completato, gli errori di ordine, direzione e forma, i suggerimenti; poi l'esito, l'errore grafico, i candidati e il tempo di riconoscimento.
- **Nessun tratto disegnato** viene salvato: i punti restano in memoria solo durante l'esercizio, per i candidati.

## Tempi misurati

| Misura                                                                     | Risultato                     |
| -------------------------------------------------------------------------- | ----------------------------- |
| Riconoscimento (3 candidati) su 400 caratteri, Node, test unitario         | 9,4 ms                        |
| Riconoscimento nell'app con Chromium e CPU rallentata 4× (test end-to-end) | 1,2 ms                        |
| Verifica di un tratto (hanzi-writer)                                       | immediata, durante il disegno |

L'obiettivo di circa 1 secondo su un telefono di fascia media è ampiamente rispettato in queste misure. La CPU rallentata 4× simula un telefono di fascia media, ma la misura sul telefono vero resta da fare (piano di test, sezione 14).

## Test

- Unitari (`src/core/handwriting.test.ts`): confronto tra tratti, errori di ordine, direzione e forma su dati reali (十), candidati (十, 人, 日), tratti vuoti, esito, confronto tra candidato e carattere atteso, tempi.
- Componente (`src/features/study/WritingPad.test.tsx`): tocco simulato su hanzi-writer vero; tratti giusti, errore di ordine, cancella ultimo tratto, cancella tutto, nessun tratto, scelta del candidato.
- Repository (`src/data/writingReview.test.ts`): esito salvato senza tratti, stato separato, annullamento.
- End-to-end (`e2e/scrittura.spec.ts`): tratti disegnati col mouse sul motore vero (nessun modulo di prova), feedback, voto, Again, stato di ripasso; tempo con CPU rallentata.

## Limiti noti

- Senza connessione, un carattere mai usato prima non ha i dati dei tratti: compare «Dati dei tratti non disponibili» e si può solo rispondere «Non lo so». In linea i dati si scaricano da soli.
- I candidati vengono solo dai caratteri dell'archivio (al massimo 400): un carattere che non è nell'archivio non può comparire tra i candidati.
- Il riconoscimento dei candidati non tiene conto dell'ordine dei tratti (lo verifica già il motore). Con pochi tratti disegnati i candidati sono poco affidabili.
- hanzi-writer accetta solo il prossimo tratto atteso: una scrittura libera, senza aiuto tratto per tratto, non è prevista in questa fase.
- I dati coprono i 9.574 caratteri di hanzi-writer-data. I caratteri rari o tradizionali fuori elenco non si possono scrivere, e i lemmi che li contengono mostrano il messaggio di dati mancanti.
- La soglia dell'errore di ordine (220) è fissata sui dati reali dei test. Va controllata sul telefono con caratteri a molti tratti.
