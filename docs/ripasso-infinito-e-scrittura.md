<!-- Fase 6: ripasso infinito (decisione A) e scrittura come produzione (decisione B), con regole di valutazione e casi noti. -->

# Ripasso infinito e scrittura (fase 6)

Due funzioni che non cambiano il ripasso della fase 2: si aggiungono solo un tipo di evento (`review.extra`) e una competenza (`production`).

## Decisione A — ripasso infinito

- In **Allenamento** il pulsante **«Ripassa ancora»** apre una sessione (`/allenamento/sessione?modo=extra`, `mode = 'extra'`) con carte **già studiate e non scadute**.
- **Coda** (`buildExtraQueue`, `src/core/studyQueue.ts`): solo coppie lemma-competenza con uno stato e scadenza futura, nelle modalità attive e disponibili; ordine lessicografico come nella fase 2:
  1. errori recenti (ultima risposta della coppia nelle ultime 24 ore = Again);
  2. stati fragili (stabilità < 2 giorni);
  3. tutte le altre, dalla scadenza più vicina.
     Poi la stessa disposizione delle sessioni normali (alternanza delle modalità, quota sotto il 40%). Le carte scadute restano al ripasso regolare.
- **Registrazione**: di default ogni risposta scrive **solo** l'evento `review.extra` (lemma, competenza, voto, tempo di risposta, data, `updatesState: false`). Nessuna riga in `reviews`, nessuna modifica in `srsStates`: **scadenze invariate**.
- **Impostazione `srs.extraUpdatesState`** (spenta di default): se attiva, la risposta extra passa da `recordReview` come una normale (stato e scadenza aggiornati) e si scrive anche `review.extra` con `updatesState: true` e l'id della risposta.
- **Annullamento**: aggiunge `review.extra.undone` (con l'id dell'evento annullato); non cancella nulla.
- **Limite giornaliero** `srs.extraPerDay`: 50 di default (0–500). Si contano le revisioni extra del giorno locale non annullate; a limite raggiunto la sessione dice di cambiarlo in Impostazioni.
- **Conteggi separati**: nel riepilogo della sessione («Revisioni regolari» e «Revisioni extra») e in Statistiche (riquadro «Revisioni extra»: oggi, 7 e 30 giorni).
- **Schema**: nessuna nuova versione Dexie (gli eventi sono già indicizzati per tipo).

## Decisione B — scrittura (produzione)

Nuova competenza **`production`** («Scrittura (produzione)»), distinta dalla scrittura a mano della fase 5 (`writing`), con il proprio stato SRS. Si scrive con la tastiera (anche cinese).

### Esercizi

- **Dal significato**: si mostra il significato, si scrivono i caratteri della parola.
- **Completamento**: una frase d'esempio con la parola mancante, **senza opzioni** (la versione a scelta esiste già come «Frase con lacuna»).
- **Traduzione italiano → cinese** di una frase d'esempio.

Il tipo ruota con il numero di ripassi; senza frasi che contengono la parola c'è solo «dal significato». Solo lemmi già studiati: la competenza segue le regole della coda (un lemma nuovo parte dal riconoscimento, le altre modalità arrivano dal giorno dopo). In Allenamento c'è una sezione **«Scrittura»** che avvia solo questa competenza, senza nuovi lemmi. Esclusi: produzione libera e trasformazioni sintattiche.

Il pinyin non compare nella domanda; dopo la risposta i caratteri della risposta attesa hanno il pinyin, se il pulsante globale lo permette.

### Regole di valutazione (`src/core/production.ts`, tutto sul dispositivo, nessuna AI)

1. **Normalizzazione** (`normalizeAnswer`): Unicode NFKC (larghezza piena → normale), minuscole, via spazi e punteggiatura cinese e occidentale; il pinyin, con diacritici o con numeri, diventa la forma numerica.
2. **Risposte accettate**: i caratteri del lemma e le sue alternative (`lemma.acceptedAnswers`); per la traduzione la frase d'esempio e le sue alternative (`example.acceptedAnswers`). Campi facoltativi e non indicizzati.
3. **Giusta** se la risposta normalizzata coincide con una accettata → si sceglie il voto.
4. **Sbagliata** solo quando è certo → «Di nuovo» registrato subito, con il tipo di errore:
   - **vuota** («Non lo so»);
   - **pinyin**: risposta in pinyin al posto dei caratteri, con i toni giusti (`pinyinOnly`) o sbagliati (`tones`);
   - **significato**: i caratteri di un'altra parola dell'archivio con un'altra lettura (`otherWord`);
   - **carattere**: un'altra parola dell'archivio con la stessa lettura (`homophone`) o un solo carattere diverso da una risposta accettata (`oneChar`).
5. Altrimenti **«da verificare»**: lo stato non cambia subito. Lo studente sceglie:
   - **«Contesto: è giusta»**: si registra l'evento `production.contest`, la risposta (solo spazi esterni tolti) entra nelle alternative accettate (del lemma o della frase tradotta, con un evento `update`), poi si sceglie il voto;
   - **«Era sbagliata»**: vale «Di nuovo».
6. L'esito (tipo, risposta, verdetto, tipo di errore, contestazione) va nel campo facoltativo `review.production`; nessuna nuova versione Dexie.

Statistiche: risposte, giuste, sbagliate, da verificare (ultimi 30 giorni) e contestazioni.

## Casi noti

- Una traduzione corretta ma diversa dalla frase d'esempio risulta «da verificare» la prima volta; dopo la contestazione è accettata.
- Una contestazione sbagliata aggiunge un'alternativa sbagliata: si toglie modificando il dato (in questa fase non c'è un editor delle alternative).
- Per la traduzione, un solo carattere diverso nella frase non è classificato (troppo incerto): è «da verificare».
- Le parole di un solo carattere scritte con un altro carattere qualunque non dell'archivio sono «errore di carattere» (un carattere diverso).
- Le revisioni extra non contano nel limite dei nuovi lemmi né nelle scadenze; con `srs.extraUpdatesState` attivo contano anche come risposte regolari nelle statistiche di ripasso.
