<!-- Fase 7b: ascolto con file audio importati dall'utente, dettato, metadati e licenze; decisioni, limiti e casi noti. -->

# Fase 7b — Ascolto

Riferimento: specifica, sezione «Ascolto e fonologia». Versione 0.7.2.

## Cosa c'è

- **Area Ascolto** in Allenamento (`/allenamento/ascolto`). Si importano file audio propri, o di un dataset scaricato dall'utente, e si abbinano ai lemmi o alle frasi d'esempio. L'importazione è a blocchi, con l'abbinamento proposto dal nome del file: caratteri del lemma (`书.mp3`), pinyin numerico (`shu1.mp3`, `ni3_hao3.wav`) o testo della frase. Si può correggere a mano scrivendo i caratteri del lemma o il testo della frase. I file senza corrispondenza non si importano e il riepilogo li elenca.
- **Metadati obbligatori** per ogni file: fonte e licenza. Il nome del parlante (o dell'autore) è obbligatorio per le licenze con attribuzione (CC BY, CC BY-SA, CC BY-NC); per «altra licenza» serve il testo. Senza fonte e licenza il file non si importa: il controllo è sia nell'interfaccia sia nel repository.
- **Licenze ammesse**: CC0, CC BY, CC BY-SA, CC BY-NC, «mia registrazione», altra. CC BY-NC è accettata perché il file resta solo sul dispositivo e l'app non lo ridistribuisce mai (decisione dell'utente).
- **Lettore**: ascolta e pausa, «da capo», ripetizione continua, velocità da 0,7 a 1,2 a passi di 0,1. La velocità scelta si ricorda (`audio.rate` in `settings`).
- **Competenza ascolto** nella coda, con il proprio stato per lemma (fase 2, invariata). È disponibile solo per i lemmi con almeno un audio con fonte e licenza.
- **Esercizi di ascolto**, alternati con il numero di ripassi:
  - **scelta**: si sente la parola e la si sceglie tra 4 opzioni (serve l'audio della parola);
  - **dettato**: si scrivono pinyin con i toni (numeri o accenti) oppure caratteri. Se il lemma ha l'audio di una frase, il dettato è sulla frase.
    Il dettato sbagliato vale «Di nuovo» e si registra subito; quello giusto si valuta.
- **Tipologia degli errori** (specifica): confusione tonale (stesse sillabe, toni diversi), sillaba non riconosciuta, mancato recupero lessicale (caratteri sbagliati o scelta sbagliata), nessuna risposta. Va nel campo facoltativo `review.listening` (tipo di esercizio, risposta, esito, tipo di errore, velocità, numero di ascolti), non indicizzato.
- **Lemmi senza audio**: l'app lo dice in modo chiaro. Nella scheda del lemma compare «Questo lemma non ha audio» con il link all'importazione; dopo la risposta di ogni esercizio, lo stesso messaggio; nell'area Ascolto c'è l'elenco «Lemmi senza audio».
- **Offline**: gli audio sono blob in IndexedDB e funzionano senza rete dopo l'importazione.
- **Spazio**: limite configurabile (`audio.maxTotalMB`, 200 MB di default, da 10 a 2000). Oltre il limite l'importazione si ferma con un messaggio. Ogni file è al massimo 5 MB; formati mp3, m4a, ogg, wav.

## Decisioni

- **Niente sintesi vocale**: la voce del dispositivo usata finora nell'ascolto e nella scheda del lemma è stata tolta (`src/app/speech.ts` rimosso). Si ascoltano solo i file importati.
  **Aggiornamento**: `src/app/speech.ts` è tornato come pulsante facoltativo «voce sintetica», dichiarato come tale, sul fronte delle carte di riconoscimento e pinyin senza audio importato. La competenza ascolto continua a usare solo audio importati con fonte e licenza.
- **Nessun audio nel repository né nei backup remoti**: l'export JSON normale e il backup remoto contengono solo i metadati degli audio. I file sono solo nell'export «con gli audio», che l'utente sceglie dopo averne vista la dimensione, e nelle copie di sicurezza che restano sul dispositivo (`docs/fase1-protezione-dati.md`). Dopo un ripristino su un altro dispositivo, i file vanno reimportati. Un vecchio export che conteneva gli audio in base64 si può ancora ripristinare.
- **Schema Dexie v7**: indice `exampleId` sugli audio, con la migrazione esplicita `upgradeV6toV7`, testata. Gli audio salvati prima, senza fonte né licenza, ricevono `needsMetadata: true` con un evento `update` ciascuno. Restano ascoltabili nella scheda, ma sono esclusi dagli esercizi finché l'utente non completa fonte e licenza («Fonte e licenza»).
- **Audio delle frasi**: legato alla frase (`exampleId`) e al primo lemma della frase. Cancellando la frase si cancella anche il suo audio, con un evento.
- I test usano solo un **tono sinusoidale** generato dal test (WAV), mai registrazioni reali.

## Limiti e casi noti

- Coppie minime e identificazione del tono di una sillaba isolata (specifica) non ci sono ancora: servono registrazioni di sillabe, che l'utente può importare, ma gli esercizi dedicati sono rinviati.
- La segmentazione errata non si riconosce: pinyin e risposta si confrontano senza spazi.
- Per il dettato di una frase, la risposta in caratteri deve coincidere con la frase (punteggiatura e spazi esclusi). Le varianti accettate della produzione scritta non valgono qui.
- Il browser può impedire l'avvio automatico dell'audio: in quel caso basta premere «Ascolta».
- La registrazione dell'utente e il confronto della pronuncia sono fuori da questa fase.
