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

- **0.18.1, richiesta del titolare**: le carte di ascolto non usano più la voce del dispositivo (muta su Android 17). Entrano solo parole con audio importato o registrazione; le note qui sotto sulla voce del dispositivo valgono ancora per frasi, testi e schede.
- **Voce sintetica dove manca un audio** (decisione del titolare, sostituisce le due righe qui sotto): se una parola non ha un audio importato valido, l'esercizio di ascolto usa la voce del dispositivo, sempre dichiarata come sintetica. Gli audio importati hanno la precedenza.
  - **Fonte salvata** in ogni risposta (`audioSource`: `imported`, `recorded` o `tts`): il resoconto le conta separate.
  - **Scelta della voce** (`src/core/voices.ts`, `src/app/speech.ts`): solo mandarino, mai cantonese; prima la Cina continentale e le voci offline; la voce scelta in Impostazioni vale se c'è ancora. L'elenco si aspetta fino a 1,5 secondi perché su molti telefoni arriva in ritardo.
  - **Se la voce manca** l'app lo dice, spiega come installarla sul sistema in uso e non propone l'ascolto.
  - **Più modi di chiedere la voce** (`speechMethods`): voce migliore, sola lingua `zh-CN`, altre voci. Se il suono non parte entro 3 secondi si passa al successivo. «Prova la voce» (`VoiceCheck`) chiede all'utente se ha sentito e salva il modo in localStorage (`hanzi-studio.voce`, solo su questo dispositivo): un modo confermato basta per proporre l'ascolto anche se il telefono non elenca voci.
  - **L'elenco non basta**: Chrome su Android costruisce le voci da `isLanguageAvailable` e ignora l'esito di `setLanguage`; «sul dispositivo» non prova che i dati siano scaricati. Una frase finita prima di `minSpeechMs` conta come muta. Chrome tiene il motore scelto al suo avvio: dopo un cambio serve «Arresto forzato».
  - **Mai `cancel` a vuoto**, e una pausa di 120 ms dopo uno vero: su alcuni Android altrimenti si perde la frase che segue.
  - **Riproduzione automatica** (`ui.settings.autoplay`): in ogni modalità; sul fronte solo nel riconoscimento, altrimenti sul retro, per non svelare la risposta.
  - **Nessun suono prima di un tocco**: se il browser lo permette (la sessione si è aperta con un tocco) anche la prima carta suona da sola; altrimenti aspetta «Ascolta». Velocità da 0,5 a 1,2 e pulsante «Più lento».
  - **Niente valanga**: le parole già studiate cominciano l'ascolto 5 al giorno (20 in una sessione di solo ascolto), e solo nei posti che le scadute lasciano liberi (`LISTENING_INTRO_PER_DAY` in `src/core/studyQueue.ts`). Una parola mai vista non comincia mai dalla voce sintetica.
  - **Omofoni** (他, 她): nella scelta non compaiono insieme e nel dettato di una parola valgono entrambi.
  - Si può spegnere: Impostazioni → «Ascolto con la voce sintetica» (`srs.listeningVoice`).
- **Niente sintesi vocale** (superata): la voce del dispositivo usata finora nell'ascolto e nella scheda del lemma è stata tolta (`src/app/speech.ts` rimosso). Si ascoltano solo i file importati.
  **Aggiornamento**: `src/app/speech.ts` è tornato come pulsante facoltativo «voce sintetica», dichiarato come tale, sul fronte delle carte di riconoscimento e pinyin senza audio importato. La competenza ascolto continua a usare solo audio importati con fonte e licenza.
- **Eccezione**: le registrazioni libere di `docs/registrazioni.md`, ammesse dal titolare.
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
